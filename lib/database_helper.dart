import 'package:sqflite/sqflite.dart';
import 'package:path/path.dart';

class DatabaseHelper {
  static final DatabaseHelper _instance = DatabaseHelper._internal();
  factory DatabaseHelper() => _instance;
  DatabaseHelper._internal();

  static Database? _database;

  Future<Database> get database async {
    if (_database != null) return _database!;
    _database = await _initDb();
    return _database!;
  }

  Future<Database> _initDb() async {
    String path = join(await getDatabasesPath(), 'capture_queue.db');
    return await openDatabase(
      path,
      version: 1,
      onCreate: _onCreate,
    );
  }

  Future _onCreate(Database db, int version) async {
    await db.execute('''
      CREATE TABLE captures (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filePath TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        isSynced INTEGER DEFAULT 0
      )
    ''');
  }

  Future<int> insertCapture(String filePath) async {
    final db = await database;
    Map<String, dynamic> row = {
      'filePath': filePath,
      'timestamp': DateTime.now().toIso8601String(),
      'isSynced': 0,
    };
    return await db.insert('captures', row);
  }

  Future<List<Map<String, dynamic>>> getUnsyncedCaptures() async {
    final db = await database;
    return await db.query('captures', where: 'isSynced = ?', whereArgs: [0]);
  }

  Future<int> markCaptureSynced(int id) async {
    final db = await database;
    return await db.update(
      'captures',
      {'isSynced': 1},
      where: 'id = ?',
      whereArgs: [id],
    );
  }
}
