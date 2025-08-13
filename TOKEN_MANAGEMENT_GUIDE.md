# Shiprocket Token Management System

## Overview

This system automatically manages Shiprocket authentication tokens using MongoDB storage. It eliminates the need for manual token refresh by automatically logging in and refreshing tokens before they expire.

## Features

- ✅ **Automatic Token Management**: Tokens are automatically refreshed before expiry
- ✅ **MongoDB Storage**: Secure token storage with expiry tracking
- ✅ **Smart Refresh Logic**: Refreshes tokens on the 9th day (1 day before expiry)
- ✅ **Health Monitoring**: Real-time token status and health checks
- ✅ **Graceful Error Handling**: Robust error handling and recovery
- ✅ **Background Scheduler**: Automatic checks every 6 hours

## How It Works

### Token Lifecycle

1. **Initial Login**: System logs into Shiprocket using credentials from `.env`
2. **Token Storage**: Token is stored in MongoDB with 10-day expiry date
3. **Automatic Monitoring**: System checks token status every 6 hours
4. **Smart Refresh**: Token is refreshed on the 9th day (24 hours before expiry)
5. **Seamless Operation**: All API calls use the valid token automatically

### Database Schema

```javascript
{
  login_name: "shiprocket_main",     // Identifier for the login
  token: "eyJ0eXAiOiJKV1QiLCJhb...", // JWT token from Shiprocket
  created_at: "2024-01-15T10:30:00Z", // Token creation timestamp
  valid_until: "2024-01-25T10:30:00Z", // Token expiry date (10 days)
  email: "your@email.com",           // Email used for login
  last_used: "2024-01-15T11:45:00Z"  // Last time token was used
}
```

## Setup Instructions

### 1. Install MongoDB

Make sure MongoDB is installed and running on your system:

```bash
# Windows (using chocolatey)
choco install mongodb

# macOS (using homebrew)
brew install mongodb-community

# Ubuntu/Debian
sudo apt-get install mongodb
```

### 2. Configure Environment Variables

Update your `.env` file with MongoDB settings:

```env
# MongoDB Configuration
MONGODB_URL=mongodb://localhost:27017
MONGODB_DB_NAME=shiprocket_tokens

# Shiprocket Credentials (required for auto-login)
SHIPROCKET_EMAIL=your-shiprocket-email@domain.com
SHIPROCKET_PASSWORD=your-shiprocket-password
```

### 3. Initialize the System

Run the initialization script:

```bash
node setup/init-token-system.js
```

This will:
- Connect to MongoDB
- Create necessary database indexes
- Perform initial Shiprocket login
- Store the first token
- Display system status

### 4. Start the Server

```bash
npm start
```

The server will automatically:
- Connect to MongoDB
- Start the token refresh scheduler
- Begin monitoring token expiry

## API Endpoints

### Token Management

#### Get Token Status
```http
GET /api/tokens/status
```

Response:
```json
{
  "success": true,
  "database": {
    "status": "connected",
    "message": "Database connection healthy"
  },
  "tokens": {
    "total_tokens": 1,
    "valid_tokens": 1,
    "expired_tokens": 0,
    "tokens": [
      {
        "login_name": "shiprocket_main",
        "created_at": "2024-01-15T10:30:00Z",
        "valid_until": "2024-01-25T10:30:00Z",
        "is_valid": true,
        "days_until_expiry": 8
      }
    ]
  }
}
```

#### Manual Token Refresh
```http
POST /api/tokens/refresh
```

Response:
```json
{
  "success": true,
  "message": "Token refreshed successfully",
  "tokenLength": 1234,
  "timestamp": "2024-01-15T12:00:00Z"
}
```

#### Cleanup Expired Tokens
```http
POST /api/tokens/cleanup
```

Response:
```json
{
  "success": true,
  "message": "Cleaned up 2 expired tokens",
  "deletedCount": 2
}
```

### Enhanced Health Check
```http
GET /health
```

Response:
```json
{
  "success": true,
  "service": "WhatsApp Notification Service with Auto Token Management",
  "database": {
    "status": "connected",
    "message": "Database connection healthy"
  },
  "tokens": {
    "total": 1,
    "valid": 1,
    "expired": 0
  },
  "config": {
    "baseUrl": "https://api.dotpe.in",
    "wabaNumber": "917700002746",
    "merchantId": "21755"
  }
}
```

## Monitoring and Maintenance

### Automatic Monitoring

The system automatically:
- Checks token status every 6 hours
- Refreshes tokens 24 hours before expiry
- Logs all token operations
- Handles network failures gracefully

### Manual Monitoring

Check token status anytime:
```bash
curl http://localhost:3000/api/tokens/status
```

### Logs to Watch

```bash
# Successful token refresh
✅ Token refreshed successfully

# Token status check
🔍 Checking for tokens that need refresh...
✅ All tokens are valid

# Automatic refresh triggered
🔄 Found 1 token(s) that need refresh
🔄 Refreshing token for: shiprocket_main
✅ Token refreshed successfully
```

## Troubleshooting

### Common Issues

#### 1. MongoDB Connection Failed
```
❌ MongoDB connection error: connect ECONNREFUSED 127.0.0.1:27017
```

**Solution**: Ensure MongoDB is running
```bash
# Windows
net start MongoDB

# macOS/Linux
sudo systemctl start mongod
```

#### 2. Shiprocket Login Failed
```
❌ Shiprocket login failed: 401 Unauthorized
```

**Solution**: Check credentials in `.env` file
- Verify `SHIPROCKET_EMAIL` is correct
- Verify `SHIPROCKET_PASSWORD` is correct
- Ensure account is active

#### 3. Token Refresh Failed
```
❌ Error refreshing token: Network timeout
```

**Solution**: Check network connectivity and Shiprocket API status

### Debug Mode

Enable detailed logging:
```env
DEBUG_LOGS=true
```

## Security Considerations

1. **Environment Variables**: Never commit `.env` file to version control
2. **Database Security**: Use MongoDB authentication in production
3. **Token Storage**: Tokens are stored securely in MongoDB
4. **Network Security**: Use HTTPS in production environments

## Production Deployment

### MongoDB Atlas (Cloud)

For production, use MongoDB Atlas:

```env
MONGODB_URL=mongodb+srv://username:password@cluster.mongodb.net/
MONGODB_DB_NAME=shiprocket_tokens_prod
```

### Docker Deployment

```dockerfile
# Add to your Dockerfile
RUN npm install mongodb
COPY config/database.js ./config/
COPY services/token-manager.js ./services/
```

### Environment Variables for Production

```env
NODE_ENV=production
MONGODB_URL=mongodb+srv://your-atlas-connection-string
MONGODB_DB_NAME=shiprocket_tokens_prod
SHIPROCKET_EMAIL=your-production-email
SHIPROCKET_PASSWORD=your-production-password
```

## Benefits

### Before Token Management System
- ❌ Manual token refresh every 10 days
- ❌ Service downtime when tokens expire
- ❌ No token monitoring
- ❌ Risk of forgotten renewals

### After Token Management System
- ✅ Fully automated token management
- ✅ Zero downtime from token expiry
- ✅ Real-time token monitoring
- ✅ Proactive refresh before expiry
- ✅ Detailed logging and health checks

## Support

For issues or questions:
1. Check the logs for error messages
2. Verify MongoDB is running
3. Test Shiprocket credentials manually
4. Check network connectivity
5. Review the troubleshooting section above

The system is designed to be self-healing and should recover automatically from most issues.