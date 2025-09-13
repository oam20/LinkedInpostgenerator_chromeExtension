class AILinkedInGenerator {
    constructor() {
        this.apiKey = '';
        this.init();
    }

    init() {
        this.loadStoredData();
        this.bindEvents();
    }

    async loadStoredData() {
        try {
            const result = await chrome.storage.local.get(['apiKey']);
            if (result.apiKey) {
                document.getElementById('api-key').value = result.apiKey;
                this.apiKey = result.apiKey;
            }
        } catch (error) {
            console.error('Error loading stored data:', error);
        }
    }

    bindEvents() {
        // Topic selection
        document.getElementById('topic-select').addEventListener('change', (e) => {
            const customSection = document.getElementById('custom-topic-section');
            if (e.target.value === 'custom') {
                customSection.style.display = 'block';
            } else {
                customSection.style.display = 'none';
            }
        });

        // API key storage
        document.getElementById('api-key').addEventListener('input', async (e) => {
            this.apiKey = e.target.value;
            try {
                await chrome.storage.local.set({ apiKey: this.apiKey });
            } catch (error) {
                console.error('Error storing API key:', error);
            }
        });

        // Generate button
        document.getElementById('generate-btn').addEventListener('click', () => {
            this.generatePost();
        });

        // Copy button
        document.getElementById('copy-btn').addEventListener('click', () => {
            this.copyToClipboard();
        });

        // Insert button
        document.getElementById('insert-btn').addEventListener('click', () => {
            this.insertToLinkedIn();
        });
    }

    async generatePost() {
        if (!this.apiKey) {
            this.showToast('Please enter your OpenAI API key', 'error');
            return;
        }

        const topic = document.getElementById('topic-select').value;
        const customTopic = document.getElementById('custom-topic').value;
        
        if (!topic) {
            this.showToast('Please select a topic', 'error');
            return;
        }

        if (topic === 'custom' && !customTopic) {
            this.showToast('Please enter a custom topic', 'error');
            return;
        }

        const tone = document.getElementById('tone-select').value;
        const length = document.getElementById('length-select').value;
        const includeHashtags = document.getElementById('include-hashtags').checked;
        const includeEmojis = document.getElementById('include-emojis').checked;
        const includeCTA = document.getElementById('include-cta').checked;

        this.setLoading(true);

        try {
            const prompt = this.buildPrompt(topic, customTopic, tone, length, includeHashtags, includeEmojis, includeCTA);
            const generatedPost = await this.callOpenAI(prompt);
            
            document.getElementById('generated-post').value = generatedPost;
            document.getElementById('result-section').style.display = 'block';
            
            this.showToast('Post generated successfully!', 'success');
        } catch (error) {
            console.error('Error generating post:', error);
            this.showToast('Error generating post. Please check your API key and try again.', 'error');
        } finally {
            this.setLoading(false);
        }
    }

    buildPrompt(topic, customTopic, tone, length, includeHashtags, includeEmojis, includeCTA) {
        const topicMap = {
            'llm': 'Large Language Models (LLMs) and their latest developments',
            'generative-ai': 'Generative AI and its applications across industries',
            'computer-vision': 'Computer Vision breakthroughs and real-world applications',
            'nlp': 'Natural Language Processing advancements and use cases',
            'machine-learning': 'Machine Learning trends and best practices',
            'deep-learning': 'Deep Learning innovations and architectures',
            'ai-ethics': 'AI Ethics, Responsible AI, and bias mitigation',
            'automation': 'AI-powered automation and its impact on work',
            'ai-tools': 'AI tools for productivity and business optimization'
        };

        const actualTopic = topic === 'custom' ? customTopic : topicMap[topic];
        
        let prompt = `Create an engaging LinkedIn post about ${actualTopic}. `;
        
        // Tone instructions
        const toneInstructions = {
            'professional': 'Use a professional, authoritative tone suitable for business leaders and industry experts.',
            'casual': 'Use a conversational, approachable tone that feels personal and relatable.',
            'enthusiastic': 'Use an excited, passionate tone that shows genuine enthusiasm for the topic.',
            'educational': 'Use an informative, teaching tone that explains concepts clearly.',
            'thought-leadership': 'Use an insightful, forward-thinking tone that positions you as an industry thought leader.'
        };
        
        prompt += toneInstructions[tone] + ' ';

        // Length instructions
        const lengthInstructions = {
            'short': 'Keep it concise with 1-2 short paragraphs.',
            'medium': 'Write 3-4 well-developed paragraphs.',
            'long': 'Create a comprehensive post with 5 or more paragraphs, including detailed insights.'
        };
        
        prompt += lengthInstructions[length] + ' ';

        // Additional requirements
        prompt += 'Make sure the content is current, relevant, and provides value to LinkedIn professionals. ';
        prompt += 'Include specific examples, statistics, or recent developments when possible. ';
        
        if (includeHashtags) {
            prompt += 'Include 5-8 relevant hashtags at the end. ';
        }
        
        if (includeEmojis) {
            prompt += 'Use appropriate emojis to make the post more engaging. ';
        }
        
        if (includeCTA) {
            prompt += 'End with a compelling call-to-action that encourages engagement (questions, comments, shares). ';
        }

        prompt += 'Format the post for LinkedIn with proper line breaks and spacing.';

        return prompt;
    }

    async callOpenAI(prompt) {
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.apiKey}`
            },
            body: JSON.stringify({
                model: 'gpt-3.5-turbo',
                messages: [
                    {
                        role: 'system',
                        content: 'You are an expert LinkedIn content creator specializing in AI and ML topics. Create engaging, professional posts that drive engagement and provide value to the AI/ML community.'
                    },
                    {
                        role: 'user',
                        content: prompt
                    }
                ],
                max_tokens: 1000,
                temperature: 0.7
            })
        });

        if (!response.ok) {
            throw new Error(`OpenAI API error: ${response.status}`);
        }

        const data = await response.json();
        return data.choices[0].message.content.trim();
    }

    async copyToClipboard() {
        const postText = document.getElementById('generated-post').value;
        if (!postText) {
            this.showToast('No post to copy', 'error');
            return;
        }

        try {
            await navigator.clipboard.writeText(postText);
            this.showToast('Post copied to clipboard!', 'success');
        } catch (error) {
            console.error('Error copying to clipboard:', error);
            this.showToast('Error copying to clipboard', 'error');
        }
    }

    async insertToLinkedIn() {
        const postText = document.getElementById('generated-post').value;
        if (!postText) {
            this.showToast('No post to insert', 'error');
            return;
        }

        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            if (!tab.url.includes('linkedin.com')) {
                this.showToast('Please navigate to LinkedIn first', 'error');
                return;
            }

            // First, ensure content script is injected
            try {
                await chrome.scripting.executeScript({
                    target: { tabId: tab.id },
                    files: ['content.js']
                });
            } catch (injectionError) {
                console.log('Content script already injected or injection failed:', injectionError);
            }

            // Wait a moment for injection
            setTimeout(async () => {
                try {
                    const response = await chrome.tabs.sendMessage(tab.id, {
                        action: 'insertPost',
                        text: postText
                    });

                    if (response && response.success) {
                        this.showToast('Post inserted into LinkedIn!', 'success');
                        setTimeout(() => window.close(), 1500);
                    } else {
                        this.showToast('Could not insert post. Try copying to clipboard instead.', 'error');
                    }
                } catch (messageError) {
                    console.error('Error sending message to content script:', messageError);
                    this.showToast('LinkedIn integration failed. Use "Copy to Clipboard" instead.', 'error');
                }
            }, 500);

        } catch (error) {
            console.error('Error inserting post:', error);
            this.showToast('Error inserting post. Try copying to clipboard instead.', 'error');
        }
    }

    setLoading(loading) {
        const btn = document.getElementById('generate-btn');
        const btnText = btn.querySelector('.btn-text');
        const spinner = btn.querySelector('.spinner');

        if (loading) {
            btn.disabled = true;
            btnText.textContent = 'Generating...';
            spinner.style.display = 'block';
        } else {
            btn.disabled = false;
            btnText.textContent = 'Generate Post';
            spinner.style.display = 'none';
        }
    }

    showToast(message, type = 'success') {
        // Remove existing toasts
        const existingToasts = document.querySelectorAll('.toast');
        existingToasts.forEach(toast => toast.remove());

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        document.body.appendChild(toast);

        setTimeout(() => {
            toast.remove();
        }, 3000);
    }
}

// Initialize the app when the popup loads
document.addEventListener('DOMContentLoaded', () => {
    new AILinkedInGenerator();
});
