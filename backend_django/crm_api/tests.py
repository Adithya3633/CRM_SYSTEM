from io import StringIO

from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from .models import Contact, Customer, Lead, LeadActivity, MeetingNote, Organization, Purchase, User


class LoginViewTests(TestCase):
    def setUp(self):
        organization = Organization.objects.create(name='Test organization')
        self.admin = User.objects.create_user(
            'admin@example.com',
            'password123',
            name='Admin',
            role=User.Role.ADMIN,
            organization=organization,
        )
        User.objects.create_user(
            'sales@example.com',
            'password123',
            name='Sales user',
            role=User.Role.SALES_EXECUTIVE,
            organization=organization,
        )
        self.client = APIClient()

    def test_accepts_correct_account_type(self):
        response = self.client.post(
            '/api/auth/login',
            {'email': self.admin.email, 'password': 'password123', 'account_type': 'admin'},
        )

        self.assertEqual(response.status_code, 200)

    def test_rejects_mismatched_account_type(self):
        response = self.client.post(
            '/api/auth/login',
            {'email': self.admin.email, 'password': 'password123', 'account_type': 'user'},
        )

        self.assertEqual(response.status_code, 403)

    def test_accepts_legacy_login_without_account_type(self):
        response = self.client.post(
            '/api/auth/login',
            {'email': self.admin.email, 'password': 'password123'},
        )

        self.assertEqual(response.status_code, 200)

    def test_allows_preflight_from_project_preview_deployments(self):
        origin = 'https://crmsystem-ny880x4yu-av748346-5887s-projects.vercel.app'
        response = self.client.options(
            '/api/auth/login',
            HTTP_ORIGIN=origin,
            HTTP_ACCESS_CONTROL_REQUEST_METHOD='POST',
            HTTP_ACCESS_CONTROL_REQUEST_HEADERS='content-type',
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response['Access-Control-Allow-Origin'], origin)

    def test_rejects_unrelated_vercel_preview_origin(self):
        response = self.client.options(
            '/api/auth/login',
            HTTP_ORIGIN='https://unrelated-project.vercel.app',
            HTTP_ACCESS_CONTROL_REQUEST_METHOD='POST',
        )

        self.assertNotIn('Access-Control-Allow-Origin', response)


class LeadFeatureTests(TestCase):
    def setUp(self):
        self.organization = Organization.objects.create(name='Lead test organization')
        self.admin = User.objects.create_user(
            'lead-admin@example.com',
            'password123',
            name='Lead Admin',
            role=User.Role.ADMIN,
            organization=self.organization,
        )
        self.sales_user = User.objects.create_user(
            'lead-sales@example.com',
            'password123',
            name='Sales User',
            role=User.Role.SALES_EXECUTIVE,
            organization=self.organization,
        )
        self.client = APIClient()
        self.client.force_authenticate(user=self.admin)

    def test_leads_are_paginated_and_filtered_on_the_server(self):
        for index in range(25):
            Lead.objects.create(
                name=f'Qualified Lead {index}',
                stage=Lead.Stage.QUALIFIED,
                organization=self.organization,
                assigned_to=self.admin,
            )

        response = self.client.get('/api/leads?page=2&page_size=20&stage=qualified&search=Qualified')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['count'], 25)
        self.assertEqual(response.data['page'], 2)
        self.assertEqual(response.data['page_size'], 20)
        self.assertEqual(response.data['total_pages'], 2)
        self.assertEqual(len(response.data['results']), 5)

    def test_lead_pagination_rejects_unsupported_page_sizes(self):
        response = self.client.get('/api/leads?page_size=25')

        self.assertEqual(response.status_code, 400)
        self.assertIn('page_size', response.data)

    def test_duplicate_email_and_normalized_phone_are_rejected_within_organization(self):
        Lead.objects.create(
            name='Existing lead',
            email='jane@example.com',
            phone='+1 (555) 010-1234',
            organization=self.organization,
            assigned_to=self.admin,
        )

        response = self.client.post('/api/leads', {
            'name': 'Duplicate lead',
            'email': 'JANE@example.com',
            'phone': '1-555-010-1234',
        }, format='json')

        self.assertEqual(response.status_code, 409)
        self.assertIn('email', response.data)
        self.assertIn('phone', response.data)

    def test_updating_a_lead_with_its_existing_contact_details_is_allowed(self):
        lead = Lead.objects.create(
            name='Existing lead',
            email='jane@example.com',
            phone='+1 (555) 010-1234',
            organization=self.organization,
            assigned_to=self.admin,
        )

        response = self.client.put(
            f'/api/leads/{lead.id}',
            {'email': 'JANE@example.com', 'phone': '1-555-010-1234'},
            format='json',
        )

        self.assertEqual(response.status_code, 200)

    def test_duplicate_contact_details_are_allowed_in_another_organization(self):
        Lead.objects.create(
            name='Existing lead',
            email='jane@example.com',
            phone='+1 (555) 010-1234',
            organization=self.organization,
            assigned_to=self.admin,
        )
        other_organization = Organization.objects.create(name='Other organization')
        other_admin = User.objects.create_user(
            'other-admin@example.com',
            'password123',
            name='Other Admin',
            role=User.Role.ADMIN,
            organization=other_organization,
        )
        self.client.force_authenticate(user=other_admin)

        response = self.client.post('/api/leads', {
            'name': 'Different organization lead',
            'email': 'jane@example.com',
            'phone': '+1 (555) 010-1234',
        }, format='json')

        self.assertEqual(response.status_code, 201)

    def test_lead_activity_records_creation_stage_assignment_and_follow_up(self):
        response = self.client.post('/api/leads', {
            'name': 'Activity lead',
            'assigned_to': self.sales_user.id,
        }, format='json')
        lead_id = response.data['id']

        self.client.patch(f'/api/leads/{lead_id}/stage', {'stage': Lead.Stage.CONTACTED}, format='json')
        self.client.put(
            f'/api/leads/{lead_id}',
            {'assigned_to': self.admin.id},
            format='json',
        )
        follow_up = self.client.post(
            f'/api/leads/{lead_id}/activities',
            {'details': 'Sent a follow-up email'},
            format='json',
        )
        detail = self.client.get(f'/api/leads/{lead_id}')

        self.assertEqual(response.status_code, 201)
        self.assertEqual(follow_up.status_code, 201)
        self.assertEqual(follow_up.data['action'], LeadActivity.Action.FOLLOW_UP)
        self.assertEqual(follow_up.data['actor_name'], self.admin.name)
        self.assertEqual(detail.status_code, 200)
        actions = {activity['action'] for activity in detail.data['activities']}
        self.assertEqual(
            actions,
            {
                LeadActivity.Action.CREATED,
                LeadActivity.Action.ASSIGNED,
                LeadActivity.Action.STAGE_CHANGED,
                LeadActivity.Action.FOLLOW_UP,
            },
        )
        self.assertTrue(any(
            activity['details'] == 'Sent a follow-up email'
            for activity in detail.data['activities']
        ))
        self.assertEqual(
            LeadActivity.objects.filter(lead_id=lead_id, action=LeadActivity.Action.ASSIGNED).count(),
            2,
        )


class SeedDemoCommandTests(TestCase):
    def test_creates_demo_data_once_for_an_empty_database(self):
        call_command('seed_demo', stdout=StringIO())

        self.assertEqual(User.objects.count(), 4)
        self.assertEqual(Lead.objects.count(), 10)
        self.assertEqual(Customer.objects.count(), 4)
        self.assertEqual(Contact.objects.count(), 2)
        self.assertEqual(Purchase.objects.count(), 4)
        self.assertEqual(MeetingNote.objects.count(), 2)
        demo_lead = Lead.objects.get(email='contact@techstart.com')
        demo_follow_up = LeadActivity.objects.get(lead=demo_lead, action=LeadActivity.Action.FOLLOW_UP)
        self.assertEqual(
            demo_follow_up.details,
            'Demo follow-up: Reviewed lead details and confirmed the next outreach step.',
        )
        self.assertEqual(demo_follow_up.actor.name, 'Admin User')

        LeadActivity.objects.all().delete()
        call_command('seed_demo', stdout=StringIO())

        self.assertEqual(User.objects.count(), 4)
        self.assertEqual(Organization.objects.count(), 1)
        self.assertEqual(Lead.objects.count(), 10)
        self.assertEqual(
            LeadActivity.objects.filter(
                lead=demo_lead,
                action=LeadActivity.Action.FOLLOW_UP,
            ).count(),
            1,
        )
        call_command('seed_demo', stdout=StringIO())
        self.assertEqual(LeadActivity.objects.count(), 1)

    def test_seeds_demo_data_without_mixing_existing_organization(self):
        organization = Organization.objects.create(name='Existing organization')
        User.objects.create_user(
            'owner@example.com',
            'password123',
            name='Existing owner',
            role=User.Role.ADMIN,
            organization=organization,
        )

        call_command('seed_demo', stdout=StringIO())

        self.assertEqual(User.objects.count(), 5)
        self.assertEqual(Organization.objects.count(), 2)
        self.assertEqual(Lead.objects.count(), 10)
        self.assertEqual(LeadActivity.objects.count(), 1)
        self.assertEqual(
            User.objects.get(email='owner@example.com').organization,
            organization,
        )
