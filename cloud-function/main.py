import functions_framework
import json
import base64
import os
from anthropic import Anthropic
from google.cloud import secretmanager
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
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

def load_processing_instructions(spreadsheet_id, project_id):
    """Load processing instructions from Secret Manager"""
    instructions = get_secret('grockery-processing-instructions', project_id)
    if not instructions:
        raise Exception("Could not load processing instructions from Secret Manager")
    
    # Replace placeholder with actual spreadsheet ID
    return instructions.replace('{SPREADSHEET_ID}', spreadsheet_id)

@functions_framework.http
def grockery_processor(request):
    """HTTP Cloud Function for processing receipt images with Grockery"""
    
    # Set CORS headers for preflight requests
    if request.method == 'OPTIONS':
        headers = {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Access-Control-Max-Age': '3600'
        }
        return ('', 204, headers)

    # Set CORS headers for actual requests
    headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
    }

    try:
        # Parse request data
        request_json = request.get_json(silent=True)
        if not request_json:
            return json.dumps({'error': 'No JSON data received'}), 400, headers
        
        image_base64 = request_json.get('image')
        spreadsheet_id = request_json.get('spreadsheetId')
        anthropic_api_key = request_json.get('anthropicApiKey')
        
        if not image_base64 or not spreadsheet_id or not anthropic_api_key:
            return json.dumps({'error': 'Missing image, spreadsheetId, or anthropicApiKey'}), 400, headers

        # Validate API key format
        if not anthropic_api_key.startswith('sk-ant-'):
            return json.dumps({'error': 'Invalid Anthropic API key format'}), 400, headers

        # Get project ID from environment
        project_id = os.environ.get('GCP_PROJECT')
        if not project_id:
            return json.dumps({'error': 'Project ID not configured'}), 500, headers

        # Initialize Anthropic client
        client = Anthropic(api_key=anthropic_api_key)

        # Load processing instructions from Secret Manager
        instructions = load_processing_instructions(spreadsheet_id, project_id)

        # Prepare message for Claude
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

        # Call Anthropic API
        logger.info("Calling Anthropic API for receipt processing")
        response = client.messages.create(
            model="claude-3-5-sonnet-20241022",
            max_tokens=4000,
            messages=[{
                "role": "user",
                "content": message_content
            }]
        )

        # Extract and parse the response
        result_text = response.content[0].text
        logger.info(f"Received response from Anthropic: {len(result_text)} characters")

        # Try to parse JSON from the response
        try:
            # Look for JSON in the response
            import re
            json_match = re.search(r'\{.*\}', result_text, re.DOTALL)
            if json_match:
                result_data = json.loads(json_match.group())
            else:
                # If no JSON found, return the raw text
                result_data = {
                    "error": "No structured data found in response",
                    "raw_response": result_text
                }
        except json.JSONDecodeError:
            result_data = {
                "error": "Failed to parse JSON response",
                "raw_response": result_text
            }

        return json.dumps(result_data), 200, headers

    except Exception as e:
        logger.error(f"Error processing receipt: {str(e)}")
        error_response = {
            'error': f'Internal server error: {str(e)}'
        }
        return json.dumps(error_response), 500, headers