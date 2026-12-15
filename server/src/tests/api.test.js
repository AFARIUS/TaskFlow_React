import request from 'supertest';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    test,
} from 'vitest';

import app from '../app.js';
import pool from '../db/pool.js';

const agent = request.agent(app);

const testEmail = 'taskflow-test@example.com';
const secondEmail = 'taskflow-second@example.com';

let firstUserTaskId = null;
let secondUserTaskId = null;

beforeAll(async () => {
    await pool.query('DELETE FROM tasks');
    await pool.query('DELETE FROM users');
});

afterAll(async () => {
    await pool.query('DELETE FROM tasks');
    await pool.query('DELETE FROM users');

    try {
        await pool.query('DELETE FROM user_sessions');
    } catch {
        // Таблица может отсутствовать, если сессии не создавались.
    }

    await pool.end();
});

describe('TaskFlow API', () => {
    test('GET /api/health возвращает ok', async () => {
        const response = await request(app)
            .get('/api/health');

        expect(response.status).toBe(200);
        expect(response.body).toEqual({
            status: 'ok',
        });
    });

    test('регистрация создает пользователя и сессию', async () => {
        const response = await agent
            .post('/api/auth/register')
            .send({
                name: 'Test Student',
                email: testEmail,
                password: 'password123',
            });

        expect(response.status).toBe(201);
        expect(response.body.email).toBe(testEmail);
        expect(response.body.name).toBe('Test Student');
        expect(response.headers['set-cookie']).toBeDefined();
        expect(response.body.password_hash).toBeUndefined();
    });

    test('вход работает после выхода', async () => {
        await agent
            .post('/api/auth/logout')
            .expect(204);

        const response = await agent
            .post('/api/auth/login')
            .send({
                email: testEmail,
                password: 'password123',
            });

        expect(response.status).toBe(200);
        expect(response.body.email).toBe(testEmail);
    });

    test('авторизованный пользователь получает задачи', async () => {
        const response = await agent
            .get('/api/tasks');

        expect(response.status).toBe(200);
        expect(Array.isArray(response.body)).toBe(true);
    });

    test('авторизованный пользователь создает задачу', async () => {
        const response = await agent
            .post('/api/tasks')
            .send({
                title: 'Проверить тесты',
                project: 'TaskFlow',
                description: 'Интеграционная проверка',
                status: 'В работе',
                priority: 'Высокий',
                dueDate: '2026-12-30',
            });

        expect(response.status).toBe(201);
        expect(response.body.title).toBe('Проверить тесты');
        expect(response.body.description).toBe(
            'Интеграционная проверка'
        );

        firstUserTaskId = response.body.id;
    });

    test('неверные данные задачи возвращают 400', async () => {
        const response = await agent
            .post('/api/tasks')
            .send({
                title: '',
                project: 'TaskFlow',
                status: 'Неизвестно',
                priority: 'Высокий',
            });

        expect(response.status).toBe(400);
        expect(response.body.message).toBeTruthy();
    });

    test('пользователь не получает чужую задачу', async () => {
        const secondAgent = request.agent(app);

        const registration = await secondAgent
            .post('/api/auth/register')
            .send({
                name: 'Second Student',
                email: secondEmail,
                password: 'password123',
            });

        expect(registration.status).toBe(201);

        const created = await secondAgent
            .post('/api/tasks')
            .send({
                title: 'Чужая задача',
                project: 'TaskFlow',
                status: 'Нужно сделать',
                priority: 'Средний',
            });

        expect(created.status).toBe(201);

        secondUserTaskId = created.body.id;

        const foreignTask = await agent
            .get(`/api/tasks/${secondUserTaskId}`);

        expect(foreignTask.status).toBe(404);

        const ownTask = await agent
            .get(`/api/tasks/${firstUserTaskId}`);

        expect(ownTask.status).toBe(200);
    });
});