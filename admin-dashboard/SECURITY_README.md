# WorkWatch Security & FCM Configuration

## 1. Firebase Firestore Security Rules
To apply these rules, go to your Firebase Console -> Firestore Database -> Rules.

\`\`\`javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    
    // Helper function to check if the user is an admin
    function isAdmin() {
      // Assumes authentication and existence of the user in 'admins' collection
      return request.auth != null && exists(/databases/$(database)/documents/admins/$(request.auth.uid));
    }

    match /screenshots/{screenshotId} {
      // Admins can read, update (flag), and delete any screenshot
      allow read, update, delete: if isAdmin();
      
      // Devices can ONLY create their own screenshots
      allow create: if request.auth != null 
                    && request.resource.data.employeeId == request.auth.uid;
    }

    match /employees/{employeeId} {
      // Admins have full access to employee records
      allow read, write: if isAdmin();
      
      // Employees can only read their own record (to check isActive status)
      allow read: if request.auth != null && request.auth.uid == employeeId;
      
      // Devices can update their 'lastSeen' and 'deviceToken'
      allow update: if request.auth != null && request.auth.uid == employeeId;
    }

    match /system/config {
      // Only admins can read/write global settings
      allow read, write: if isAdmin();
    }
    
    match /admins/{adminId} {
      // Only superadmins (or manually via console) can manage admins
      allow read: if request.auth != null;
      allow write: if false; // Recommend managing roles manually in Firebase Console or via Cloud Functions
    }
  }
}
\`\`\`

## 2. Firebase Storage Security Rules
To apply these rules, go to your Firebase Console -> Storage -> Rules.

\`\`\`javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    
    // Helper function to check if the user is an admin
    function isAdmin() {
      return request.auth != null && firestore.exists(/databases/(default)/documents/admins/$(request.auth.uid));
    }

    // Capture uploads path
    match /screenshots/{employeeId}/{fileName} {
      // Only admins can read screenshots across the board
      allow read: if isAdmin();
      
      // A device can only upload to its own assigned directory
      allow write: if request.auth != null && request.auth.uid == employeeId;
    }
  }
}
\`\`\`

## 3. FCM Payload specification (Remote Commands)
The Admin Dashboard can interact with devices via Firebase Cloud Messaging (FCM). In a production environment, you would use a Firebase Cloud Function to handle the actual sending securely.

When the Admin toggles the \`isActive\` field for an employee, send a high-priority data payload to the device's registered \`deviceToken\`.

### Payload to Disable Monitoring:
\`\`\`json
{
  "message": {
    "token": "<EMPLOYEE_DEVICE_TOKEN>",
    "data": {
      "command": "STOP_MONITORING"
    },
    "android": {
      "priority": "high"
    }
  }
}
\`\`\`

### Payload to Re-Enable Monitoring:
\`\`\`json
{
  "message": {
    "token": "<EMPLOYEE_DEVICE_TOKEN>",
    "data": {
      "command": "START_MONITORING"
    },
    "android": {
      "priority": "high"
    }
  }
}
\`\`\`

### Android Client Handling:
On the Kotlin side, intercept these via \`FirebaseMessagingService\`:
\`\`\`kotlin
override fun onMessageReceived(remoteMessage: RemoteMessage) {
    if (remoteMessage.data.isNotEmpty()) {
        val command = remoteMessage.data["command"]
        if (command == "STOP_MONITORING") {
            val serviceIntent = Intent(this, MonitoringService::class.java)
            stopService(serviceIntent)
        } else if (command == "START_MONITORING") {
             // (Assuming MediaProjection token is still valid or triggers prompt sequence)
        }
    }
}
\`\`\`
