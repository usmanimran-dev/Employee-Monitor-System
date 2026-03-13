import 'dart:convert';
import 'dart:io';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:device_info_plus/device_info_plus.dart';

class FirebaseHelper {
  final _firestore = FirebaseFirestore.instance;
  final _auth = FirebaseAuth.instance;

  /// Convert screenshot to Base64 to save directly to Firestore (Bypassing Storage)
  /// Returns the Base64 data URL
  Future<String?> uploadScreenshot(String filePath) async {
    final file = File(filePath);
    if (!file.existsSync()) return null;

    try {
      final bytes = await file.readAsBytes();
      final base64String = base64Encode(bytes);
      return 'data:image/jpeg;base64,$base64String';
    } catch (e) {
      print("Error encoding to base64: $e");
      return null;
    }
  }

  /// Write screenshot metadata to Firestore `screenshots` collection.
  Future<void> writeMetadata({
    required String screenshotUrl,
    required String filePath,
  }) async {
    final user = _auth.currentUser;
    final employeeId = user?.uid ?? 'unknown';
    final employeeName = user?.displayName ?? 'Unknown Employee';
    final deviceModel = await _getDeviceModel();
    final fileSize = await File(filePath).length();

    await _firestore.collection('screenshots').add({
      'employeeId': employeeId,
      'employeeName': employeeName,
      'timestamp': FieldValue.serverTimestamp(),
      'screenshotUrl': screenshotUrl,
      'deviceModel': deviceModel,
      'appInForeground': 'unknown',
      'fileSizeKb': (fileSize / 1024).round(),
      'uploadedAt': FieldValue.serverTimestamp(),
      'flagged': false,
      'flagReason': '',
    });
  }

  Future<String> _getDeviceModel() async {
    final info = DeviceInfoPlugin();
    if (Platform.isAndroid) {
      final android = await info.androidInfo;
      return '${android.brand} ${android.model}';
    }
    return 'Unknown';
  }
}
