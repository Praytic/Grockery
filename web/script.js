const form = document.getElementById('receipt-form');
const fileInput = document.getElementById('receipt-image');
const fileLabel = document.getElementById('file-label');
const submitBtn = document.getElementById('submit-btn');
const buttonText = document.getElementById('button-text');
const loading = document.getElementById('loading');
const status = document.getElementById('status');
const anthropicKeyInput = document.getElementById('anthropic-key');
const authCard = document.getElementById('auth-card');
const mainCard = document.getElementById('main-card');
const userInfo = document.getElementById('user-info');
const userAvatar = document.getElementById('user-avatar');
const userName = document.getElementById('user-name');
const userEmail = document.getElementById('user-email');
const signOutBtn = document.getElementById('sign-out-btn');
const anthropicKeyGroup = document.getElementById('anthropic-key-group');

let currentUser = null;
let googleToken = null;

function handleCredentialResponse(response) {
    googleToken = response.credential;
    
    const payload = JSON.parse(atob(response.credential.split('.')[1]));
    currentUser = {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
        picture: payload.picture
    };
    
    showMainInterface();
}

function showMainInterface() {
    authCard.style.display = 'none';
    mainCard.style.display = 'block';
    
    userAvatar.src = currentUser.picture;
    userName.textContent = currentUser.name;
    userEmail.textContent = currentUser.email;
    
    checkStoredApiKey();
}

function checkStoredApiKey() {
    fetch('https://us-central1-praytic-global.cloudfunctions.net/grockery', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            googleToken: googleToken,
            checkApiKey: true
        })
    }).then(response => response.json())
      .then(data => {
          if (data.hasApiKey) {
              anthropicKeyGroup.style.display = 'none';
              showStatus('API key found. Ready to process receipts!', 'success');
          }
      }).catch(() => {
          console.log('Could not check stored API key');
      });
}

signOutBtn.addEventListener('click', function() {
    currentUser = null;
    googleToken = null;
    authCard.style.display = 'block';
    mainCard.style.display = 'none';
    form.reset();
    fileLabel.classList.remove('has-file');
    fileLabel.innerHTML = `
        <span class="upload-icon">📸</span>
        <span>Click to upload receipt image or drag & drop</span>
    `;
    hideStatus();
    anthropicKeyGroup.style.display = 'block';
});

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

form.addEventListener('submit', async function(e) {
    e.preventDefault();
    
    if (!currentUser || !googleToken) {
        showStatus('Please sign in with Google first', 'error');
        return;
    }
    
    const file = fileInput.files[0];
    const anthropicKey = anthropicKeyInput.value;
    
    if (!file) {
        showStatus('Please provide a receipt image', 'error');
        return;
    }

    if (anthropicKey && !anthropicKey.startsWith('sk-ant-')) {
        showStatus('Invalid Anthropic API key format. It should start with "sk-ant-"', 'error');
        return;
    }

    submitBtn.disabled = true;
    buttonText.style.display = 'none';
    loading.classList.add('active');
    hideStatus();

    try {
        const base64Image = await fileToBase64(file);
        
        const payload = {
            image: base64Image,
            googleToken: googleToken
        };
        
        if (anthropicKey) {
            payload.anthropicApiKey = anthropicKey;
        }

        const functionUrl = 'https://us-central1-praytic-global.cloudfunctions.net/grockery';
        
        const response = await fetch(functionUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
        }

        const result = await response.json();
        
        if (result.error) {
            throw new Error(result.error);
        }
        
        showStatus('Receipt processed successfully! Data has been added to your Google Sheet.', 'success');
        
        if (anthropicKey) {
            anthropicKeyGroup.style.display = 'none';
            showStatus('Receipt processed successfully! Your API key has been saved securely.', 'success');
        }
        
        form.reset();
        fileLabel.classList.remove('has-file');
        fileLabel.innerHTML = `
            <span class="upload-icon">📸</span>
            <span>Click to upload receipt image or drag & drop</span>
        `;

    } catch (error) {
        console.error('Error processing receipt:', error);
        showStatus('Error processing receipt: ' + error.message, 'error');
        
        const mainCardElement = document.querySelector('.main-card');
        mainCardElement.classList.add('shake');
        setTimeout(() => {
            mainCardElement.classList.remove('shake');
        }, 600);
    } finally {
        submitBtn.disabled = false;
        buttonText.style.display = 'inline';
        loading.classList.remove('active');
    }
});

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
            const base64 = reader.result.split(',')[1];
            resolve(base64);
        };
        reader.onerror = error => reject(error);
    });
}

function showStatus(message, type) {
    status.textContent = message;
    status.className = `status ${type}`;
    status.style.display = 'block';
}

function hideStatus() {
    status.style.display = 'none';
}

window.handleCredentialResponse = handleCredentialResponse;