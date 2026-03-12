import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'dart:async';
import 'dart:io';
import 'dart:math';

import 'database_helper.dart';
import 'firebase_helper.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp();
  runApp(const MyApp());
}

class MyApp extends StatelessWidget {
  const MyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Employee Monitor',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorSchemeSeed: Colors.indigo,
        useMaterial3: true,
      ),
      home: const MonitorHome(),
    );
  }
}

class MonitorHome extends StatefulWidget {
  const MonitorHome({super.key});

  @override
  State<MonitorHome> createState() => _MonitorHomeState();
}

class _MonitorHomeState extends State<MonitorHome> {
  static const platform =
      MethodChannel('com.example.employee_monitor/screen_capture');
  bool isMonitoring = false;
  Timer? _captureTimer;
  Timer? _uploadTimer;
  final Random _random = Random();
  String statusMessage = 'Ready to start monitoring';
  int captureCount = 0;

  @override
  void initState() {
    super.initState();
    _requestBatteryOptIgnore();
  }

  @override
  void dispose() {
    _captureTimer?.cancel();
    _uploadTimer?.cancel();
    super.dispose();
  }

  Future<void> _requestBatteryOptIgnore() async {
    try {
      await platform.invokeMethod('requestIgnoreBatteryOptimizations');
    } on PlatformException catch (_) {
      // Ignored on devices that don't support this
    }
  }

  /// Schedules the next screenshot at a random interval between 5-20 minutes
  void _scheduleNextCapture() {
    final randomMinutes = 5 + _random.nextInt(16); // 5 to 20 minutes
    _captureTimer = Timer(Duration(minutes: randomMinutes), () async {
      await _triggerCapture();
      // After capturing, schedule the next one
      if (isMonitoring) {
        _scheduleNextCapture();
      }
    });

    setState(() {
      statusMessage = 'Next capture in ~$randomMinutes minutes';
    });
  }

  /// Starts the upload sync loop every 10 minutes
  void _startUploadSync() {
    _uploadTimer = Timer.periodic(const Duration(minutes: 10), (timer) async {
      await _syncOfflineCaptures();
    });
  }

  /// Triggers a single screen capture via native Kotlin service
  Future<void> _triggerCapture() async {
    try {
      await platform.invokeMethod('captureFrame');
      captureCount++;
      setState(() {
        statusMessage = 'Captured screenshot #$captureCount';
      });

      // Save to local DB queue
      final dbHelper = DatabaseHelper();
      // The native code saves the file; we log the expected path
      final timestamp =
          DateTime.now().toIso8601String().replaceAll(':', '-').split('.')[0];
      final filePath =
          '/storage/emulated/0/Android/data/com.example.employee_monitor/files/Pictures/Captures/Screenshot_$timestamp.jpg';
      await dbHelper.insertCapture(filePath);

      // Try to upload immediately if online
      await _syncOfflineCaptures();
    } on PlatformException catch (e) {
      setState(() {
        statusMessage = 'Capture failed: ${e.message}';
      });
    }
  }

  /// Checks connectivity and uploads any pending captures from local DB
  Future<void> _syncOfflineCaptures() async {
    final connectivityResult = await Connectivity().checkConnectivity();
    if (connectivityResult.contains(ConnectivityResult.none)) {
      return; // No internet, stay in queue
    }

    final dbHelper = DatabaseHelper();
    final uploader = FirebaseHelper();
    final pendingCaptures = await dbHelper.getUnsyncedCaptures();

    for (var capture in pendingCaptures) {
      String path = capture['filePath'];
      String id = capture['id'].toString();

      File f = File(path);
      if (f.existsSync()) {
        bool uploaded = await uploader.uploadImageWithMetadata(f);
        if (uploaded) {
          await dbHelper.markCaptureSynced(int.parse(id));
          f.deleteSync(); // Cleanup local file
        }
      }
    }
  }

  void toggleMonitoring() async {
    if (!isMonitoring) {
      // Start MediaProjection and Foreground Service
      try {
        await platform.invokeMethod('startScreenCapture');

        setState(() {
          isMonitoring = true;
          statusMessage = 'Monitoring started...';
        });

        // Schedule random screenshot captures
        _scheduleNextCapture();

        // Start periodic upload sync
        _startUploadSync();
      } on PlatformException catch (e) {
        setState(() {
          statusMessage = 'Failed to start: ${e.message}';
        });
      }
    } else {
      // Stop monitoring
      try {
        await platform.invokeMethod('stopScreenCapture');
        _captureTimer?.cancel();
        _uploadTimer?.cancel();

        setState(() {
          isMonitoring = false;
          statusMessage = 'Monitoring stopped';
          captureCount = 0;
        });
      } on PlatformException catch (e) {
        setState(() {
          statusMessage = 'Failed to stop: ${e.message}';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Device Monitoring'),
        centerTitle: true,
      ),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                isMonitoring ? Icons.visibility : Icons.visibility_off,
                size: 100,
                color: isMonitoring ? Colors.green : Colors.grey,
              ),
              const SizedBox(height: 20),
              Text(
                isMonitoring ? 'Monitoring Active' : 'Monitoring Stopped',
                style:
                    const TextStyle(fontSize: 24, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 10),
              Text(
                statusMessage,
                style: TextStyle(fontSize: 14, color: Colors.grey[600]),
                textAlign: TextAlign.center,
              ),
              if (isMonitoring)
                Padding(
                  padding: const EdgeInsets.only(top: 8.0),
                  child: Text(
                    'Screenshots taken: $captureCount',
                    style: const TextStyle(fontSize: 14, color: Colors.indigo),
                  ),
                ),
              const SizedBox(height: 40),
              ElevatedButton(
                onPressed: toggleMonitoring,
                style: ElevatedButton.styleFrom(
                  backgroundColor: isMonitoring ? Colors.red : Colors.green,
                  foregroundColor: Colors.white,
                  padding:
                      const EdgeInsets.symmetric(horizontal: 40, vertical: 15),
                ),
                child: Text(
                  isMonitoring ? 'Stop Monitoring' : 'Start Secure Session',
                  style: const TextStyle(fontSize: 18),
                ),
              ),
              const SizedBox(height: 20),
              if (isMonitoring)
                OutlinedButton.icon(
                  onPressed: _triggerCapture,
                  icon: const Icon(Icons.camera_alt),
                  label: const Text('Capture Now'),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
