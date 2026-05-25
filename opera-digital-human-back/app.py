from flask import Flask, request, jsonify
from flask_cors import CORS
import sqlite3
import datetime
import os

app = Flask(__name__)
CORS(app) # 允许前端跨域请求

DB_FILE = 'database.db'

def init_db():
    """初始化 SQLite 数据库和表"""
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    # 创建历史记录表
    c.execute('''
        CREATE TABLE IF NOT EXISTS history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            prompt TEXT,
            image_url TEXT,
            model_url TEXT,
            original_model_url TEXT,
            created_at TEXT
        )
    ''')
    conn.commit()
    conn.close()

@app.route('/api/history', methods=['GET'])
def get_history():
    """获取所有历史记录，按时间倒序"""
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute('SELECT id, prompt, image_url, model_url, original_model_url, created_at FROM history ORDER BY id DESC')
    rows = c.fetchall()
    conn.close()
    
    history_list = []
    for row in rows:
        history_list.append({
            'id': row[0],
            'prompt': row[1],
            'imageUrl': row[2],
            'modelUrl': row[3],
            'originalModelUrl': row[4],
            'time': row[5]
        })
    return jsonify(history_list)

@app.route('/api/history', methods=['POST'])
def add_history():
    """新增一条历史记录"""
    data = request.json
    prompt = data.get('prompt', '')
    image_url = data.get('imageUrl', '')
    model_url = data.get('modelUrl', '')
    original_model_url = data.get('originalModelUrl', '')
    created_at = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute('''
        INSERT INTO history (prompt, image_url, model_url, original_model_url, created_at)
        VALUES (?, ?, ?, ?, ?)
    ''', (prompt, image_url, model_url, original_model_url, created_at))
    new_id = c.lastrowid
    conn.commit()
    conn.close()
    
    return jsonify({'success': True, 'id': new_id, 'time': created_at})

@app.route('/api/history/<int:item_id>', methods=['DELETE'])
def delete_history(item_id):
    """删除指定历史记录"""
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute('DELETE FROM history WHERE id = ?', (item_id,))
    conn.commit()
    conn.close()
    return jsonify({'success': True})

if __name__ == '__main__':
    # 启动前确保数据库已初始化
    init_db()
    print("========================================")
    print("=  数据库后端服务已启动，端口: 5000    =")
    print("=  前端可以向 http://localhost:5000 发起请求 =")
    print("========================================")
    app.run(host='0.0.0.0', port=5000, debug=True)
