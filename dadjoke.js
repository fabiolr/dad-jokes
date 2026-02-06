const https = require('https');
const cron = require('node-cron');

// Configuration
const CONFIG = {
  vestaboard: {
    apiKey: '7ed76bff+f825+4229+87d5+d921e2f1f762',
    endpoint: 'https://rw.vestaboard.com/'
  },
  dadJoke: {
    endpoint: 'https://icanhazdadjoke.com/',
    userAgent: 'Daily Dad Jokes Bot (github.com/fabiolr/dadjoke)'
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
    
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Error:`, error.message);
  }
}

// Schedule the job to run daily at 4 PM Eastern Time
// Cron format: second minute hour day month dayOfWeek
// 0 16 * * * = Every day at 4:00 PM
const cronExpression = '0 16 * * *';

console.log('Dad Joke Vestaboard Bot starting...');
console.log(`Scheduled to run daily at 4:00 PM Eastern Time`);

// Schedule the recurring job
cron.schedule(cronExpression, () => {
  postDailyJoke();
}, {
  scheduled: true,
  timezone: "America/New_York" // Eastern Time Zone
});

// Optional: Run immediately on startup for testing
// Uncomment the line below if you want to test the functionality immediately
// postDailyJoke();

// Keep the process running
console.log('Bot is running. Press Ctrl+C to stop.');

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down gracefully...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\nShutting down gracefully...');
  process.exit(0);
});