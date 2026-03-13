import 'package:flutter/material.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'dart:async';

import 'monitoring_controller.dart';
import 'database_helper.dart';
import 'firebase_helper.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp(
    options: const FirebaseOptions(
      apiKey: 'AIzaSyAeI6Jgyy1hMwoaPD4o9ICGEkF7zPPPa18',
      appId: '1:227559867402:android:92ed0df7c6461e323e4bf3',
      messagingSenderId: '227559867402',
      projectId: 'employeemonitor-cdc9c',
      storageBucket: 'employeemonitor-cdc9c.firebasestorage.app',
    ),
  );
  runApp(const WorkWatchApp());
}

class WorkWatchApp extends StatelessWidget {
  const WorkWatchApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'WorkWatch',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorSchemeSeed: const Color(0xFF1A73E8),
        brightness: Brightness.dark,
      ),
      home: const MonitorScreen(),
    );
  }
}

class MonitorScreen extends StatefulWidget {
  const MonitorScreen({super.key});

  @override
  State<MonitorScreen> createState() => _MonitorScreenState();
}

class _MonitorScreenState extends State<MonitorScreen> {
  bool _isMonitoring = false;
  int _uploadedCount = 0;
  int _pendingCount = 0;
  String _status = 'Ready to start';
  Timer? _syncTimer;
  final _dbHelper = DatabaseHelper();
  final _fbHelper = FirebaseHelper();
  StreamSubscription? _connectivitySub;

  @override
  void initState() {
    super.initState();
    MonitoringController.requestBatteryOptimization();
    _startSyncLoop();
    _listenConnectivity();
    _refreshPendingCount();
  }

  @override
  void dispose() {
    _syncTimer?.cancel();
    _connectivitySub?.cancel();
    super.dispose();
  }

  void _listenConnectivity() {
    _connectivitySub =
        Connectivity().onConnectivityChanged.listen((results) {
      if (results != ConnectivityResult.none) {
        _syncPendingUploads();
      }
    });
  }

  void _startSyncLoop() {
    _syncTimer = Timer.periodic(const Duration(minutes: 2), (_) {
      _checkForNewFiles();
      _syncPendingUploads();
    });
  }

  Future<void> _refreshPendingCount() async {
    final count = await _dbHelper.pendingCount();
    if (mounted) setState(() => _pendingCount = count);
  }

  Future<void> _checkForNewFiles() async {
    try {
      final files = await MonitoringController.getPendingScreenshots();
      for (final path in files) {
        await _dbHelper.insertPending(path);
      }
      await _refreshPendingCount();
    } catch (_) {}
  }

  Future<void> _syncPendingUploads() async {
    final connectivity = await Connectivity().checkConnectivity();
    if (connectivity == ConnectivityResult.none) return;

    final pending = await _dbHelper.getPending();
    for (final item in pending) {
      final filePath = item['filePath'] as String;
      final url = await _fbHelper.uploadScreenshot(filePath);
      if (url != null) {
        await _fbHelper.writeMetadata(
          screenshotUrl: url,
          filePath: filePath,
        );
        await _dbHelper.markUploaded(item['id'] as int);
        await MonitoringController.deleteFile(filePath);
        if (mounted) setState(() => _uploadedCount++);
      }
    }
    await _refreshPendingCount();
  }

  Future<void> _toggleMonitoring() async {
    if (!_isMonitoring) {
      setState(() => _status = 'Requesting permission...');
      final granted = await MonitoringController.requestMediaProjection();
      if (granted) {
        setState(() {
          _isMonitoring = true;
          _status = 'Monitoring active';
        });
        // Immediately check for files after a short delay
        Future.delayed(const Duration(seconds: 5), _checkForNewFiles);
      } else {
        setState(() => _status = 'Permission denied');
      }
    } else {
      await MonitoringController.stopMonitoring();
      setState(() {
        _isMonitoring = false;
        _status = 'Monitoring stopped';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF0D1117),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24),
          child: Column(
            children: [
              const SizedBox(height: 48),
              // Shield icon
              AnimatedContainer(
                duration: const Duration(milliseconds: 600),
                curve: Curves.easeInOut,
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: _isMonitoring
                        ? [const Color(0xFF00C853), const Color(0xFF1B5E20)]
                        : [const Color(0xFF424242), const Color(0xFF212121)],
                  ),
                  boxShadow: _isMonitoring
                      ? [
                          BoxShadow(
                            color: const Color(0xFF00C853).withOpacity(0.35),
                            blurRadius: 40,
                            spreadRadius: 8,
                          )
                        ]
                      : [],
                ),
                child: Icon(
                  _isMonitoring ? Icons.shield : Icons.shield_outlined,
                  size: 72,
                  color: Colors.white,
                ),
              ),
              const SizedBox(height: 28),
              const Text(
                'WorkWatch',
                style: TextStyle(
                  fontSize: 34,
                  fontWeight: FontWeight.w700,
                  color: Colors.white,
                  letterSpacing: 1.5,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                _status,
                style: TextStyle(
                  fontSize: 15,
                  color:
                      _isMonitoring ? const Color(0xFF00C853) : Colors.grey,
                ),
              ),
              const SizedBox(height: 48),
              // Stats cards
              Row(
                children: [
                  Expanded(
                    child: _StatCard(
                      label: 'Uploaded',
                      value: '$_uploadedCount',
                      icon: Icons.cloud_done_outlined,
                      color: const Color(0xFF1A73E8),
                    ),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: _StatCard(
                      label: 'Pending',
                      value: '$_pendingCount',
                      icon: Icons.hourglass_bottom,
                      color: const Color(0xFFFFA000),
                    ),
                  ),
                ],
              ),
              const Spacer(),
              // Main toggle button
              SizedBox(
                width: double.infinity,
                height: 58,
                child: ElevatedButton.icon(
                  onPressed: _toggleMonitoring,
                  icon: Icon(
                    _isMonitoring ? Icons.stop_circle : Icons.play_circle,
                    size: 26,
                  ),
                  label: Text(
                    _isMonitoring
                        ? 'Stop Monitoring'
                        : 'Start Secure Session',
                    style: const TextStyle(
                        fontSize: 17, fontWeight: FontWeight.w600),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor:
                        _isMonitoring ? Colors.red : const Color(0xFF00C853),
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              // Sync now button
              SizedBox(
                width: double.infinity,
                height: 48,
                child: OutlinedButton.icon(
                  onPressed: () async {
                    await _checkForNewFiles();
                    await _syncPendingUploads();
                  },
                  icon: const Icon(Icons.sync, size: 20),
                  label: const Text('Sync Now'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: Colors.grey[400],
                    side: BorderSide(color: Colors.grey[700]!),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 32),
            ],
          ),
        ),
      ),
    );
  }
}

class _StatCard extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;
  final Color color;

  const _StatCard({
    required this.label,
    required this.value,
    required this.icon,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: const Color(0xFF161B22),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFF30363D)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: color, size: 28),
          const SizedBox(height: 12),
          Text(
            value,
            style: const TextStyle(
              fontSize: 30,
              fontWeight: FontWeight.bold,
              color: Colors.white,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            label,
            style: TextStyle(fontSize: 13, color: Colors.grey[500]),
          ),
        ],
      ),
    );
  }
}
