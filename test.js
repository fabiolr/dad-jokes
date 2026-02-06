const https = require('https');

// Configuration - Update with your actual API key
const CONFIG = {
  vestaboard: {
    apiKey: '7ed76bff+f825+4229+87d5+d921e2f1f762',
    endpoint: 'https://rw.vestaboard.com/'
  },
  dadJoke: {
    endpoint: 'https://icanhazdadjoke.com/',
    userAgent: 'Dad Joke Test Script'
  }
};

// Function to test dad joke API
async function testDadJokeAPI() {
  console.log('Testing Dad Joke API...');
  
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
        console.log(`Status: ${res.statusCode}`);
        console.log(`Response: ${data}`);
        
        try {
          const jokeData = JSON.parse(data);
          if (jokeData.status === 200 && jokeData.joke) {
            console.log('✅ Dad Joke API test successful!');
            console.log(`Joke: "${jokeData.joke}"`);
            resolve(jokeData.joke);
          } else {
            console.log('❌ Dad Joke API test failed - Invalid response');
            reject(new Error('Invalid joke response'));
          }
        } catch (error) {
          console.log('❌ Dad Joke API test failed - Parse error');
          reject(error);
        }
      });
    });

    req.on('error', (error) => {
      console.log('❌ Dad Joke API test failed - Network error');
      console.error('Error:', error.message);
      reject(error);
    });

    req.end();
  });
}

// Function to test Vestaboard API
async function testVestaboardAPI(message = 'Test message from Dad Joke Bot') {
  console.log('\nTesting Vestaboard API...');
  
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
        console.log(`Status: ${res.statusCode}`);
        console.log(`Response: ${data}`);
        
        if (res.statusCode === 200) {
          try {
            const response = JSON.parse(data);
            if (response.status === 'ok') {
              console.log('✅ Vestaboard API test successful!');
              console.log(`Message ID: ${response.id}`);
              resolve(response);
            } else {
              console.log('❌ Vestaboard API test failed - Invalid response');
              reject(new Error('Invalid Vestaboard response'));
            }
          } catch (error) {
            console.log('✅ Vestaboard API test likely successful (parse error but good status)');
            resolve({ status: 'ok', raw: data });
          }
        } else {
          console.log('❌ Vestaboard API test failed');
          if (res.statusCode === 401 || res.statusCode === 403) {
            console.log('   This usually means your API key is incorrect or Read/Write API is not enabled');
          }
          reject(new Error(`HTTP ${res.statusCode}: ${data}`));
        }
      });
    });

    req.on('error', (error) => {
      console.log('❌ Vestaboard API test failed - Network error');
      console.error('Error:', error.message);
      reject(error);
    });

    req.write(postData);
    req.end();
  });
}

// Function to test reading current message from Vestaboard
async function testVestaboardRead() {
  console.log('\nTesting Vestaboard Read API...');
  
  return new Promise((resolve, reject) => {
    const options = {
      method: 'GET',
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
        console.log(`Status: ${res.statusCode}`);
        console.log(`Response: ${data}`);
        
        if (res.statusCode === 200) {
          console.log('✅ Vestaboard Read API test successful!');
          resolve(data);
        } else {
          console.log('❌ Vestaboard Read API test failed');
          reject(new Error(`HTTP ${res.statusCode}: ${data}`));
        }
      });
    });

    req.on('error', (error) => {
      console.log('❌ Vestaboard Read API test failed - Network error');
      console.error('Error:', error.message);
      reject(error);
    });

    req.end();
  });
}

// Main test function
async function runTests() {
  console.log('='.repeat(50));
  console.log('Dad Joke Vestaboard Bot - API Tests');
  console.log('='.repeat(50));
  
  try {
    // Test 1: Dad Joke API
    const joke = await testDadJokeAPI();
    
    // Test 2: Vestaboard Read API
    await testVestaboardRead();
    
    // Test 3: Vestaboard Write API with the fetched joke
    await testVestaboardAPI(joke);
    
    console.log('\n' + '='.repeat(50));
    console.log('🎉 All tests completed successfully!');
    console.log('Your bot should work correctly when scheduled.');
    console.log('='.repeat(50));
    
  } catch (error) {
    console.log('\n' + '='.repeat(50));
    console.log('❌ Tests failed. Please check the error messages above.');
    console.log('Common issues:');
    console.log('- Incorrect Vestaboard API key');
    console.log('- Read/Write API not enabled in Vestaboard settings');
    console.log('- Network connectivity issues');
    console.log('='.repeat(50));
    process.exit(1);
  }
}

// Run the tests
runTests();