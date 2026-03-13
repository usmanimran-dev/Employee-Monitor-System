import 'package:flutter/services.dart';

class MonitoringController {
  static const _channel =
      MethodChannel('com.example.employee_monitor/workwatch');

  /// Requests MediaProjection permission and starts the foreground service.
  /// Returns true if the user granted permission.
  static Future<bool> requestMediaProjection() async {
    final result = await _channel.invokeMethod<bool>('requestMediaProjection');
    return result ?? false;
  }

  /// Stops the monitoring foreground service.
  static Future<bool> stopMonitoring() async {
    final result = await _channel.invokeMethod<bool>('stopMonitoring');
    return result ?? false;
  }

  /// Asks OS to ignore battery optimizations for this app.
  static Future<void> requestBatteryOptimization() async {
    await _channel.invokeMethod('requestBatteryOptimization');
  }

  /// Returns list of file paths for screenshots saved in cacheDir.
  static Future<List<String>> getPendingScreenshots() async {
    final result =
        await _channel.invokeMethod<List<dynamic>>('getPendingScreenshots');
    return result?.cast<String>() ?? [];
  }

  /// Deletes a file at the given path from cacheDir.
  static Future<bool> deleteFile(String path) async {
    final result =
        await _channel.invokeMethod<bool>('deleteFile', {'path': path});
    return result ?? false;
  }
}
