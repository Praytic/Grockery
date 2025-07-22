import functions_framework
import json
import base64
import os
from anthropic import Anthropic
from google.cloud import secretmanager
import logging
from auth import verify_google_token, get_user_data, save_user_data, create_or_get_user_sheet, get_secret

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def load_processing_instructions(spreadsheet_id, project_id):
    """Load processing instructions from Secret Manager"""
    instructions = get_secret('grockery-processing-instructions', project_id)
    if not instructions:
        raise Exception("Could not load processing instructions from Secret Manager")
    
    return instructions.replace('{SPREADSHEET_ID}', spreadsheet_id)

@functions_framework.http
def grockery_processor(request):
    """HTTP Cloud Function for processing receipt images with Grockery"""
    
    if request.method == 'OPTIONS':
        headers = {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization',
            'Access-Control-Max-Age': '3600'
        }
        return ('', 204, headers)

    headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    }

    try:
        project_id = os.environ.get('GCP_PROJECT')
        if not project_id:
            return json.dumps({'error': 'Project ID not configured'}), 500, headers

        request_json = request.get_json(silent=True)
        if not request_json:
            return json.dumps({'error': 'No JSON data received'}), 400, headers
        
        google_token = request_json.get('googleToken')
        if not google_token:
            return json.dumps({'error': 'Google authentication token required'}), 401, headers
        
        user_info = verify_google_token(google_token, project_id)
        if not user_info:
            return json.dumps({'error': 'Invalid Google authentication token'}), 401, headers
        
        user_id = user_info['user_id']
        user_email = user_info['email']
        
        if request_json.get('checkApiKey'):
            user_data = get_user_data(user_id, project_id)
            has_api_key = bool(user_data and user_data.get('anthropic_api_key'))
            return json.dumps({'hasApiKey': has_api_key}), 200, headers
        
        image_base64 = request_json.get('image')
        anthropic_api_key = request_json.get('anthropicApiKey')
        
        if not image_base64:
            return json.dumps({'error': 'Missing image data'}), 400, headers

        user_data = get_user_data(user_id, project_id)
        
        if anthropic_api_key:
            if not anthropic_api_key.startswith('sk-ant-'):
                return json.dumps({'error': 'Invalid Anthropic API key format'}), 400, headers
            
            if not user_data:
                user_data = {}
            user_data['anthropic_api_key'] = anthropic_api_key
            user_data['email'] = user_email
            user_data['name'] = user_info.get('name', '')
            save_user_data(user_id, user_data, project_id)
        elif user_data and user_data.get('anthropic_api_key'):
            anthropic_api_key = user_data['anthropic_api_key']
        else:
            return json.dumps({'error': 'Anthropic API key required. Please provide it in your first request.'}), 400, headers

        spreadsheet_id = create_or_get_user_sheet(user_id, user_email, project_id)
        
        client = Anthropic(api_key=anthropic_api_key)

        instructions = load_processing_instructions(spreadsheet_id, project_id)

        message_content = [
            {
                "type": "text",
                "text": instructions
            },
            {
                "type": "image",
                "source": {
                    "type": "base64",
                    "media_type": "image/jpeg",
                    "data": image_base64
                }
            }
        ]

        logger.info("Calling Anthropic API for receipt processing")
        response = client.messages.create(
            model="claude-3-5-sonnet-20241022",
            max_tokens=4000,
            messages=[{
                "role": "user",
                "content": message_content
            }]
        )

        result_text = response.content[0].text
        logger.info(f"Received response from Anthropic: {len(result_text)} characters")

        try:
            import re
            json_match = re.search(r'\{.*\}', result_text, re.DOTALL)
            if json_match:
                result_data = json.loads(json_match.group())
                result_data['spreadsheet_id'] = spreadsheet_id
            else:
                result_data = {
                    "error": "No structured data found in response",
                    "raw_response": result_text,
                    "spreadsheet_id": spreadsheet_id
                }
        except json.JSONDecodeError:
            result_data = {
                "error": "Failed to parse JSON response",
                "raw_response": result_text,
                "spreadsheet_id": spreadsheet_id
            }

        return json.dumps(result_data), 200, headers

    except Exception as e:
        logger.error(f"Error processing receipt: {str(e)}")
        error_response = {
            'error': f'Internal server error: {str(e)}'
        }
        return json.dumps(error_response), 500, headers