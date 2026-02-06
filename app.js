const https = require('https');
const http = require('http');
const url = require('url');
const cron = require('node-cron');

// Configuration
const CONFIG = {
  vestaboard: {
    apiKey: '7ed76bff+f825+4229+87d5+d921e2f1f762',
    endpoint: 'https://rw.vestaboard.com/'
  },
  dadJoke: {
    endpoint: 'https://icanhazdadjoke.com/',
    userAgent: 'Daily Dad Jokes Bot (github.com/yourname/dad-joke-vestaboard)'
  },
  webhook: {
    port: process.env.PORT || 3001, // Use PORT env var or default to 3001
    path: '/trigger-joke'
  }
};

// Function to fetch a random dad joke
async function fetchDadJoke() {
  return new Promise((resolve, reject) => {
    const options = {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'User-Agent': CONFIG.dadJoke.userAgent
      }
    };

    const req = https.request(CONFIG.dadJoke.endpoint, options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const jokeData = JSON.parse(data);
          if (jokeData.status === 200 && jokeData.joke) {
            resolve(jokeData.joke);
          } else {
            reject(new Error('Invalid joke response'));
          }
        } catch (error) {
          reject(new Error('Failed to parse joke response'));
        }
      });
    });

    req.on('error', (error) => {
      reject(new Error(`Dad joke API error: ${error.message}`));
    });

    req.end();
  });
}

// Function to post message to Vestaboard
async function postToVestaboard(message) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({ text: message });
    
    const options = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Vestaboard-Read-Write-Key': CONFIG.vestaboard.apiKey
      }
    };

    const req = https.request(CONFIG.vestaboard.endpoint, options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          if (res.statusCode === 200 && response.status === 'ok') {
            resolve(response);
          } else {
            reject(new Error(`Vestaboard API error: ${res.statusCode} - ${data}`));
          }
        } catch (error) {
          reject(new Error(`Failed to parse Vestaboard response: ${data}`));
        }
      });
    });

    req.on('error', (error) => {
      reject(new Error(`Vestaboard API request error: ${error.message}`));
    });

    req.write(postData);
    req.end();
  });
}

// Main function to fetch joke and post to Vestaboard
async function postDailyJoke() {
  try {
    console.log(`[${new Date().toISOString()}] Starting daily joke update...`);
    
    // Fetch a random dad joke
    const joke = await fetchDadJoke();
    console.log(`Fetched joke: "${joke}"`);
    
    // Post to Vestaboard
    const response = await postToVestaboard(joke);
    console.log(`Successfully posted to Vestaboard! Message ID: ${response.id}`);
    
    return { success: true, joke, messageId: response.id };
    
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Error:`, error.message);
    return { success: false, error: error.message };
  }
}

// Webhook server to trigger jokes on-demand
function createWebhookServer() {
  console.log('🔧 Creating HTTP server...');
  
  const server = http.createServer(async (req, res) => {
    const parsedUrl = url.parse(req.url, true);
    const path = parsedUrl.pathname;
    const method = req.method;

    // Set CORS headers (optional - allows web browsers to call the webhook)
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    // Handle preflight requests
    if (method === 'OPTIONS') {
      res.writeHead(200);
      res.end();
      return;
    }

    // Webhook endpoint
    if (path === CONFIG.webhook.path && (method === 'GET' || method === 'POST')) {
      console.log(`[${new Date().toISOString()}] Webhook triggered from ${req.connection.remoteAddress}`);
      
      const result = await postDailyJoke();
      
      if (result.success) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          status: 'success',
          message: 'Joke posted to Vestaboard successfully!',
          joke: result.joke,
          messageId: result.messageId,
          timestamp: new Date().toISOString()
        }));
      } else {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          status: 'error',
          message: 'Failed to post joke to Vestaboard',
          error: result.error,
          timestamp: new Date().toISOString()
        }));
      }
    }
    // Health check endpoint
    else if (path === '/health' && method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        status: 'healthy',
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
      }));
    }
    // Root endpoint with instructions
    else if (path === '/' && method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(`
        <html>
          <head><title>Dad Joke Vestaboard Bot</title></head>
          <body>
            <h1>Dad Joke Vestaboard Bot</h1>
            <p>Webhook is running! Use these endpoints:</p>
            <ul>
              <li><strong>Trigger Joke:</strong> <a href="${CONFIG.webhook.path}">${CONFIG.webhook.path}</a></li>
              <li><strong>Health Check:</strong> <a href="/health">/health</a></li>
            </ul>
            <p>You can also use curl:</p>
            <pre>curl -X POST http://localhost:${CONFIG.webhook.port}${CONFIG.webhook.path}</pre>
            <p>Next scheduled joke: Daily at 4:00 PM Eastern Time</p>
          </body>
        </html>
      `);
    }
    // 404 for unknown endpoints
    else {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        status: 'error',
        message: 'Endpoint not found',
        availableEndpoints: [CONFIG.webhook.path, '/health', '/']
      }));
    }
  });

  console.log(`🔧 Attempting to listen on port ${CONFIG.webhook.port}...`);
  
  server.listen(CONFIG.webhook.port, (err) => {
    if (err) {
      console.error('❌ Failed to start server:', err.message);
      console.error('Error details:', err);
      throw err;
    }
    console.log(`🌐 Webhook server running on http://localhost:${CONFIG.webhook.port}`);
    console.log(`📞 Trigger joke: curl -X POST http://localhost:${CONFIG.webhook.port}${CONFIG.webhook.path}`);
  });

  server.on('error', (err) => {
    console.error('❌ Server error:', err.message);
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${CONFIG.webhook.port} is already in use. Try a different port.`);
    } else if (err.code === 'EACCES') {
      console.error(`Permission denied. Port ${CONFIG.webhook.port} requires elevated privileges.`);
    }
  });

  return server;
}

// Schedule the job to run daily at 4 PM Eastern Time
// Option A: Using timezone (recommended - handles DST automatically)
const cronExpression = '0 16 * * *'; // 4 PM in specified timezone
const useTimezone = true;

// Option B: Manual UTC calculation (if you prefer explicit UTC times)
// 4 PM EST = 9 PM UTC (winter), 4 PM EDT = 8 PM UTC (summer)
// Uncomment these lines and set useTimezone = false to use manual UTC
// const cronExpressionWinter = '0 21 * * *'; // 9 PM UTC (Nov-Mar)
// const cronExpressionSummer = '0 20 * * *'; // 8 PM UTC (Mar-Nov)

console.log('Dad Joke Vestaboard Bot starting...');
console.log(`📅 Scheduled to run daily at 4:00 PM Eastern Time`);

// Start the webhook server
console.log('🔧 Attempting to start webhook server...');
try {
  const server = createWebhookServer();
  console.log('✅ Webhook server creation succeeded');
} catch (error) {
  console.error('❌ Failed to create webhook server:', error.message);
  console.error('Stack trace:', error.stack);
}

if (useTimezone) {
  // Option A: Let node-cron handle timezone conversion
  cron.schedule(cronExpression, () => {
    console.log('🕐 Scheduled job triggered');
    postDailyJoke();
  }, {
    scheduled: true,
    timezone: "America/New_York" // Handles EST/EDT automatically
  });
  console.log('Using timezone-aware scheduling (handles DST automatically)');
} else {
  // Option B: Manual UTC scheduling (you would need to handle DST changes manually)
  // This is more complex and not recommended unless you have specific requirements
  console.log('Using manual UTC time calculation');
  console.log('Note: You would need to manually adjust for Daylight Saving Time');
}

// Optional: Run immediately on startup for testing
// Uncomment the line below if you want to test the functionality immediately
// postDailyJoke();

// Keep the process running
console.log('✅ Bot is running. Use Ctrl+C to stop.');
console.log('📋 Available endpoints:');
console.log(`   • Trigger joke: http://localhost:${CONFIG.webhook.port}${CONFIG.webhook.path}`);
console.log(`   • Health check: http://localhost:${CONFIG.webhook.port}/health`);

// Graceful shutdown
const gracefulShutdown = () => {
  console.log('\n🛑 Shutting down gracefully...');
  if (typeof server !== 'undefined' && server.close) {
    server.close(() => {
      console.log('HTTP server closed');
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
};

process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);