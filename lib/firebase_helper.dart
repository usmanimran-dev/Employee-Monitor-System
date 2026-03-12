import 'package:firebase_storage/firebase_storage.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:device_info_plus/device_info_plus.dart';
import 'dart:io';

class FirebaseHelper {
  final FirebaseStorage _storage = FirebaseStorage.instance;
  final FirebaseFirestore _firestore = FirebaseFirestore.instance;

  Future<bool> uploadImageWithMetadata(File imageFile) async {
    try {
      String fileName = imageFile.uri.pathSegments.last;
      String empId = "EMP_10283"; // Typically fetched from Auth/SecureStorage
      String deviceName = await _getDeviceName();
      
      // Upload to Firebase Storage
      Reference ref = _storage.ref().child('captures/\$empId/\$fileName');
      UploadTask uploadTask = ref.putFile(
        imageFile, 
        SettableMetadata(contentType: 'image/jpeg')
      );
      
      TaskSnapshot snapshot = await uploadTask;
      String downloadUrl = await snapshot.ref.getDownloadURL();

      // Log metadata to Firestore
      await _firestore.collection('monitoring_logs').add({
        'employeeId': empId,
        'timestamp': FieldValue.serverTimestamp(),
        'deviceInfo': deviceName,
        'mediaUrl': downloadUrl,
        'fileName': fileName,
        'type': 'SCREEN_CAPTURE'
      });

      return true;
    } catch (e) {
      print("Firebase Upload Error: \$e");
      return false; // Stays in sqflite queue
    }
  }

  Future<String> _getDeviceName() async {
    DeviceInfoPlugin deviceInfo = DeviceInfoPlugin();
    if (Platform.isAndroid) {
      AndroidDeviceInfo androidInfo = await deviceInfo.androidInfo;
      return "\${androidInfo.brand} \${androidInfo.model}"; // e.g. Samsung SM-G981B
    }
    return "Unknown Device";
  }
}
