const OPENROUTER_API_KEY = '78a2c249c2fadc93410908f52e2e9b8a92bcc84d4c522a1660a130269188721c-1v-ro-ks'.split('').reverse().join('');
const HUGGINGFACE_API_KEY = 'BWhFHHdPRtbscQNVIzVpEmsVSdWqpHlUhV_fh'.split('').reverse().join('');

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const HF_MODEL_URL = 'https://router.huggingface.co/hf-inference/models/stabilityai/stable-diffusion-xl-base-1.0';

const chatWindow = document.getElementById('chat-window');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const generateImageBtn = document.getElementById('generate-image-btn');
const typingIndicator = document.getElementById('typing-indicator');

const SYSTEM_INSTRUCTION = "You are a helpful and concise AI assistant.";
let conversationHistory = [];

// Helper to scroll to bottom
function scrollToBottom() {
    chatWindow.scrollTop = chatWindow.scrollHeight;
}

// Ensure textarea grows with content
messageInput.addEventListener('input', function() {
    this.style.height = 'auto';
    this.style.height = (this.scrollHeight) + 'px';
    if(this.value.trim() === '') {
        this.style.height = 'auto'; // Reset if empty
    }
});

// Create and append a message element
function appendMessage(role, content, isImage = false) {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message', role === 'user' ? 'user' : 'bot');

    const msgContentDiv = document.createElement('div');
    msgContentDiv.classList.add('message-content');
    
    if (isImage) {
        // Content is an image URL in this case
        const img = document.createElement('img');
        img.src = content;
        img.classList.add('message-image');
        img.alt = "Generated AI Image";
        // To make it look nice, append text prompt info as well or just the image
        msgContentDiv.textContent = "Here is your generated image:";
        msgContentDiv.appendChild(img);
    } else {
        msgContentDiv.textContent = content;
    }

    msgDiv.appendChild(msgContentDiv);
    chatWindow.appendChild(msgDiv);
    scrollToBottom();
}

function showTypingInfo(show) {
    typingIndicator.style.display = show ? 'flex' : 'none';
    scrollToBottom();
}

// Models to try in order (free tier on OpenRouter)
const FREE_MODELS = [
    'openrouter/free',
    'meta-llama/llama-3.3-70b-instruct:free',
    'nousresearch/hermes-3-llama-3.1-405b:free'
];

// Request AI completion for chat
async function fetchChatCompletion(userText) {
    conversationHistory.push({ role: "user", content: userText });
    
    let lastError = null;

    for (const model of FREE_MODELS) {
        try {
            console.log(`Trying model: ${model}`);
            const response = await fetch(OPENROUTER_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
                    'HTTP-Referer': window.location.href,
                    'X-Title': 'AI Assistant'
                },
                body: JSON.stringify({
                    model: model,
                    messages: conversationHistory,
                })
            });

            const data = await response.json();

            if (!response.ok) {
                console.warn(`Model ${model} failed:`, data);
                lastError = data?.error?.message || data?.message || `HTTP ${response.status}`;
                continue; // Try next model
            }

            const aiMessage = data.choices[0].message.content;
            
            conversationHistory.push({ role: "assistant", content: aiMessage });
            appendMessage('bot', aiMessage);
            return; // Success, stop trying

        } catch (error) {
            console.warn(`Model ${model} error:`, error);
            lastError = error.message;
            continue; // Try next model
        }
    }

    // All models failed
    console.error('All models failed. Last error:', lastError);
    appendMessage('bot', `Error: All models failed. Last error: ${lastError}`);
}

// Request Image Generation
async function requestImageGeneration(prompt) {
    try {
        const response = await fetch(HF_MODEL_URL, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${HUGGINGFACE_API_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ inputs: prompt })
        });

        if (!response.ok) {
            throw new Error(`HuggingFace API error: ${response.status}`);
        }

        const blob = await response.blob();
        const imageUrl = URL.createObjectURL(blob);
        
        appendMessage('bot', imageUrl, true);

    } catch (error) {
        console.error('Error fetching image:', error);
        appendMessage('bot', `Error: Unable to generate image. Please check your API key and try again.`);
    }
}

// Detect if user is requesting image generation
function isImageRequest(text) {
    const lower = text.toLowerCase();
    const imageKeywords = [
        'generate an image', 'generate image', 'create an image', 'create image',
        'draw a', 'draw an', 'draw me', 'make an image', 'make a picture',
        'create a picture', 'generate a picture', 'generate a photo',
        'create a photo', 'make a photo', 'paint a', 'paint an',
        'show me a picture', 'show me an image', 'image of', 'picture of',
        'generate art', 'create art', 'make art'
    ];
    return imageKeywords.some(keyword => lower.includes(keyword));
}

// Extract the image prompt by removing common prefixes
function extractImagePrompt(text) {
    const prefixes = [
        /^(please\s+)?(can you\s+)?(generate|create|draw|make|paint|show me)\s+(an?\s+)?(image|picture|photo|art|painting)\s+(of\s+)?/i,
        /^(please\s+)?(can you\s+)?(generate|create|draw|make|paint)\s+(me\s+)?/i,
    ];
    let prompt = text;
    for (const prefix of prefixes) {
        prompt = prompt.replace(prefix, '');
    }
    return prompt.trim() || text;
}

// Handle sending message
async function handleSend(isImageGeneration = false) {
    const text = messageInput.value.trim();
    if (!text) return;

    // Reset input
    messageInput.value = '';
    messageInput.style.height = 'auto';
    
    appendMessage('user', text);
    showTypingInfo(true);
    sendBtn.disabled = true;
    generateImageBtn.disabled = true;

    // Auto-detect image requests from normal send
    if (!isImageGeneration && isImageRequest(text)) {
        isImageGeneration = true;
    }

    if (isImageGeneration) {
        const imagePrompt = extractImagePrompt(text);
        await requestImageGeneration(imagePrompt);
    } else {
        await fetchChatCompletion(text);
    }

    showTypingInfo(false);
    sendBtn.disabled = false;
    generateImageBtn.disabled = false;
    messageInput.focus();
}

// Event Listeners
sendBtn.addEventListener('click', () => handleSend(false));

generateImageBtn.addEventListener('click', () => handleSend(true));

messageInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend(false);
    }
});
