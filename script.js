const form = document.getElementById('receipt-form');
const fileInput = document.getElementById('receipt-image');
const fileLabel = document.getElementById('file-label');
const submitBtn = document.getElementById('submit-btn');
const buttonText = document.getElementById('button-text');
const loading = document.getElementById('loading');
const status = document.getElementById('status');
const sheetUrlInput = document.getElementById('sheet-url');
const anthropicKeyInput = document.getElementById('anthropic-key');

// File input handling
fileInput.addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (file) {
        fileLabel.classList.add('has-file');
        fileLabel.innerHTML = `
            <span class="upload-icon">✅</span>
            <span>${file.name}</span>
        `;
    }
});

// Drag and drop functionality
fileLabel.addEventListener('dragover', function(e) {
    e.preventDefault();
    fileLabel.style.borderStyle = 'solid';
    fileLabel.style.borderWidth = '2px';
    fileLabel.style.transform = 'translateY(-2px)';
});

fileLabel.addEventListener('dragleave', function(e) {
    e.preventDefault();
    fileLabel.style.borderStyle = 'dashed';
    fileLabel.style.transform = 'translateY(0)';
});

fileLabel.addEventListener('drop', function(e) {
    e.preventDefault();
    fileLabel.style.borderStyle = 'dashed';
    fileLabel.style.transform = 'translateY(0)';
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        fileInput.files = files;
        const event = new Event('change', { bubbles: true });
        fileInput.dispatchEvent(event);
    }
});

// Extract spreadsheet ID from Google Sheets URL
function extractSpreadsheetId(url) {
    const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    return match ? match[1] : null;
}

// Form submission
form.addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const file = fileInput.files[0];
    const sheetUrl = sheetUrlInput.value;
    const anthropicKey = anthropicKeyInput.value;
    
    if (!file || !sheetUrl || !anthropicKey) {
        showStatus('Please provide receipt image, Google Sheets URL, and Anthropic API key', 'error');
        return;
    }

    // Validate API key format
    if (!anthropicKey.startsWith('sk-ant-')) {
        showStatus('Invalid Anthropic API key format. It should start with "sk-ant-"', 'error');
        return;
    }

    const spreadsheetId = extractSpreadsheetId(sheetUrl);
    if (!spreadsheetId) {
        showStatus('Invalid Google Sheets URL format', 'error');
        return;
    }

    // Show loading state
    submitBtn.disabled = true;
    buttonText.style.display = 'none';
    loading.classList.add('active');
    hideStatus();

    try {
        // Convert image to base64
        const base64Image = await fileToBase64(file);
        
        // Prepare the payload for GCP Cloud Function
        const payload = {
            image: base64Image,
            spreadsheetId: spreadsheetId,
            anthropicApiKey: anthropicKey
        };

        // Use direct Cloud Function URL with restricted ingress
        const functionUrl = 'https://us-central1-praytic-global.cloudfunctions.net/grockery';
        
        const response = await fetch(functionUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const result = await response.json();
        
        showStatus('Receipt processed successfully! Data has been added to your Google Sheet.', 'success');
        
        // Reset form
        form.reset();
        fileLabel.classList.remove('has-file');
        fileLabel.innerHTML = `
            <span class="upload-icon">📸</span>
            <span>Click to upload receipt image or drag & drop</span>
        `;

    } catch (error) {
        console.error('Error processing receipt:', error);
        showStatus('Error processing receipt: ' + error.message, 'error');
        
        // Add shake animation to the card
        const mainCard = document.querySelector('.main-card');
        mainCard.classList.add('shake');
        setTimeout(() => {
            mainCard.classList.remove('shake');
        }, 600);
    } finally {
        // Reset button state
        submitBtn.disabled = false;
        buttonText.style.display = 'inline';
        loading.classList.remove('active');
    }
});

// Helper function to convert file to base64
function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
            // Remove the data:image/jpeg;base64, prefix
            const base64 = reader.result.split(',')[1];
            resolve(base64);
        };
        reader.onerror = error => reject(error);
    });
}

// Helper function to show status messages
function showStatus(message, type) {
    status.textContent = message;
    status.className = `status ${type}`;
    status.style.display = 'block';
}

// Helper function to hide status
function hideStatus() {
    status.style.display = 'none';
}