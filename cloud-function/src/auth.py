import json
import os
from google.cloud import secretmanager
from google.cloud import firestore
from google.oauth2.credentials import Credentials
from google.auth.transport.requests import Request
from googleapiclient.discovery import build
import logging

logger = logging.getLogger(__name__)

def get_secret(secret_id, project_id):
    """Retrieve secret from Google Secret Manager"""
    try:
        client = secretmanager.SecretManagerServiceClient()
        name = f"projects/{project_id}/secrets/{secret_id}/versions/latest"
        response = client.access_secret_version(request={"name": name})
        return response.payload.data.decode("UTF-8")
    except Exception as e:
        logger.error(f"Error accessing secret {secret_id}: {e}")
        return None

def get_oauth_config(project_id):
    """Get OAuth client configuration from Secret Manager"""
    oauth_secret = get_secret('grockery-oauth-client', project_id)
    if not oauth_secret:
        raise Exception("OAuth client configuration not found")
    return json.loads(oauth_secret)

def verify_google_token(token, project_id):
    """Verify Google OAuth token and return user info"""
    try:
        from google.auth.transport import requests
        from google.oauth2 import id_token
        
        oauth_config = get_oauth_config(project_id)
        client_id = oauth_config['web']['client_id']
        
        idinfo = id_token.verify_oauth2_token(token, requests.Request(), client_id)
        
        if idinfo['iss'] not in ['accounts.google.com', 'https://accounts.google.com']:
            raise ValueError('Wrong issuer.')
            
        user_info = {
            'user_id': idinfo['sub'],
            'email': idinfo['email'],
            'name': idinfo.get('name', ''),
            'picture': idinfo.get('picture', '')
        }
        
        logger.info(f"Token verification successful. Available fields: {list(idinfo.keys())}")
        logger.info(f"User info extracted: email={user_info['email']}, has_name={bool(user_info['name'])}, has_picture={bool(user_info['picture'])}")
        
        return user_info
    except Exception as e:
        logger.error(f"Token verification failed: {e}")
        return None

def get_user_data(user_id, project_id):
    """Get user data from Firestore"""
    try:
        db = firestore.Client(project=project_id)
        doc_ref = db.collection('users').document(user_id)
        doc = doc_ref.get()
        
        if doc.exists:
            return doc.to_dict()
        return None
    except Exception as e:
        logger.error(f"Error getting user data: {e}")
        return None

def save_user_data(user_id, user_data, project_id):
    """Save user data to Firestore"""
    try:
        db = firestore.Client(project=project_id)
        doc_ref = db.collection('users').document(user_id)
        doc_ref.set(user_data, merge=True)
        return True
    except Exception as e:
        logger.error(f"Error saving user data: {e}")
        return False

def create_or_get_user_sheet(user_id, user_email, project_id):
    """Create or get existing Google Sheet for user"""
    try:
        service_account_key = get_secret('grockery-sheets-service-account-key', project_id)
        if not service_account_key:
            raise Exception("Service account key not found")
        
        from google.oauth2 import service_account
        credentials = service_account.Credentials.from_service_account_info(
            json.loads(service_account_key),
            scopes=['https://www.googleapis.com/auth/spreadsheets', 
                   'https://www.googleapis.com/auth/drive']
        )
        
        user_data = get_user_data(user_id, project_id)
        if user_data and user_data.get('spreadsheet_id'):
            return user_data['spreadsheet_id']
        
        sheets_service = build('sheets', 'v4', credentials=credentials)
        drive_service = build('drive', 'v3', credentials=credentials)
        
        spreadsheet_body = {
            'properties': {
                'title': f'Grockery - {user_email}'
            },
            'sheets': [{
                'properties': {
                    'title': 'Groceries',
                    'gridProperties': {
                        'rowCount': 1000,
                        'columnCount': 10
                    }
                }
            }]
        }
        
        spreadsheet = sheets_service.spreadsheets().create(body=spreadsheet_body).execute()
        spreadsheet_id = spreadsheet['spreadsheetId']
        
        header_values = [
            ['Date', 'Store', 'Item', 'Category', 'Price', 'Quantity', 'Unit', 'Total', 'Tax', 'Notes']
        ]
        
        sheets_service.spreadsheets().values().update(
            spreadsheetId=spreadsheet_id,
            range='Groceries!A1:J1',
            valueInputOption='RAW',
            body={'values': header_values}
        ).execute()
        
        drive_service.permissions().create(
            fileId=spreadsheet_id,
            body={
                'type': 'user',
                'role': 'writer',
                'emailAddress': user_email
            }
        ).execute()
        
        drive_service.permissions().create(
            fileId=spreadsheet_id,
            body={
                'type': 'user',
                'role': 'writer',
                'emailAddress': 'mcp-google-sheets-server@praytic-global.iam.gserviceaccount.com'
            }
        ).execute()
        
        if not user_data:
            user_data = {}
        user_data['spreadsheet_id'] = spreadsheet_id
        save_user_data(user_id, user_data, project_id)
        
        logger.info(f"Created new spreadsheet {spreadsheet_id} for user {user_email}")
        return spreadsheet_id
        
    except Exception as e:
        logger.error(f"Error creating/getting user sheet: {e}")
        raise e