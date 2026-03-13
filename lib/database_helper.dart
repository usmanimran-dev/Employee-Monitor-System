import 'package:sqflite/sqflite.dart';
import 'package:path_provider/path_provider.dart';

class DatabaseHelper {
  static final DatabaseHelper _instance = DatabaseHelper._();
  factory DatabaseHelper() => _instance;
  DatabaseHelper._();

  Database? _db;

  Future<Database> get database async {
    if (_db != null) return _db!;
    _db = await _initDb();
    return _db!;
  }

  Future<Database> _initDb() async {
    final dir = await getApplicationDocumentsDirectory();
    final path = '${dir.path}/workwatch.db';
    return openDatabase(path, version: 1, onCreate: _onCreate);
  }

  Future<void> _onCreate(Database db, int version) async {
    await db.execute('''
      CREATE TABLE pending_uploads (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filePath TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        status TEXT DEFAULT 'pending'
      )
    ''');
  }

  /// Insert a pending upload. Enforces max 50 items by deleting oldest.
  Future<int> insertPending(String filePath) async {
    final db = await database;

    // Check if this path already exists
    final existing = await db.query(
      'pending_uploads',
      where: 'filePath = ?',
      whereArgs: [filePath],
    );
    if (existing.isNotEmpty) return -1;

    // Enforce max 50 items
    final count = Sqflite.firstIntValue(
          await db.rawQuery('SELECT COUNT(*) FROM pending_uploads'),
        ) ?? 0;
    if (count >= 50) {
      await db.rawDelete(
        'DELETE FROM pending_uploads WHERE id IN '
        '(SELECT id FROM pending_uploads ORDER BY id ASC LIMIT ?)',
        [count - 49],
      );
    }

    return db.insert('pending_uploads', {
      'filePath': filePath,
      'timestamp': DateTime.now().toIso8601String(),
      'status': 'pending',
    });
  }

  /// Get all pending (not-yet-uploaded) records.
  Future<List<Map<String, dynamic>>> getPending() async {
    final db = await database;
    return db.query('pending_uploads',
        where: 'status = ?', whereArgs: ['pending']);
  }

  /// Remove a record after successful upload.
  Future<void> markUploaded(int id) async {
    final db = await database;
    await db.delete('pending_uploads', where: 'id = ?', whereArgs: [id]);
  }

  /// Return pending count for UI display.
  Future<int> pendingCount() async {
    final db = await database;
    return Sqflite.firstIntValue(await db.rawQuery(
          'SELECT COUNT(*) FROM pending_uploads WHERE status = ?',
          ['pending'],
        )) ??
        0;
  }
}
