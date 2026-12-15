import cors from 'cors';
import express from 'express';
import { randomUUID } from 'node:crypto';
import pool from './db/pool.js';

const app = express();
const PORT = 3000;

app.use(cors({
    origin: 'http://localhost:5173',
}));

app.use(express.json());

const allowedStatuses = [
    'Нужно сделать',
    'В работе',
    'Готово',
];

const allowedPriorities = [
    'Низкий',
    'Средний',
    'Высокий',
];

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value) {
    return UUID_PATTERN.test(value);
}

function validateTask(data, partial = false) {
    const errors = [];

    if (
        !data ||
        typeof data !== 'object' ||
        Array.isArray(data)
    ) {
        return ['Тело запроса должно быть JSON-объектом'];
    }

    if (!partial || data.title !== undefined) {
        if (
            typeof data.title !== 'string' ||
            !data.title.trim()
        ) {
            errors.push('Поле title обязательно');
        }
    }

    if (!partial || data.project !== undefined) {
        if (
            typeof data.project !== 'string' ||
            !data.project.trim()
        ) {
            errors.push('Поле project обязательно');
        }
    }

    if (
        data.status !== undefined &&
        !allowedStatuses.includes(data.status)
    ) {
        errors.push('Недопустимый status');
    }

    if (
        data.priority !== undefined &&
        !allowedPriorities.includes(data.priority)
    ) {
        errors.push('Недопустимый priority');
    }

    if (
        data.dueDate !== undefined &&
        data.dueDate !== null &&
        data.dueDate !== ''
    ) {
        if (
            typeof data.dueDate !== 'string' ||
            !/^\d{4}-\d{2}-\d{2}$/.test(data.dueDate)
        ) {
            errors.push(
                'Поле dueDate должно иметь формат YYYY-MM-DD'
            );
        }
    }

    if (
        data.description !== undefined &&
        typeof data.description !== 'string'
    ) {
        errors.push('Поле description должно быть строкой');
    }

    if (
        partial &&
        Object.keys(data).length === 0
    ) {
        errors.push('Передайте хотя бы одно поле для изменения');
    }

    return errors;
}

// Проверка соединения с PostgreSQL
app.get('/api/health', async (req, res, next) => {
    try {
        const result = await pool.query(
            'SELECT NOW() AS db_time'
        );

        res.json({
            status: 'ok',
            database: 'connected',
            dbTime: result.rows[0].db_time,
        });
    } catch (error) {
        next(error);
    }
});

// Статистика задач
app.get('/api/stats', async (req, res, next) => {
    try {
        const result = await pool.query(`
            SELECT
                COUNT(*)::int AS total,
                COUNT(*) FILTER (
                    WHERE status = 'В работе'
                )::int AS "inProgress",
                COUNT(*) FILTER (
                    WHERE status = 'Готово'
                )::int AS done
            FROM tasks
        `);

        res.json(result.rows[0]);
    } catch (error) {
        next(error);
    }
});

// Получение всех задач с фильтрами
app.get('/api/tasks', async (req, res, next) => {
    try {
        const { status, priority, project } = req.query;

        const result = await pool.query(
            `SELECT
                id,
                title,
                description,
                project,
                status,
                priority,
                due_date::text AS "dueDate",
                created_at AS "createdAt",
                updated_at AS "updatedAt"
             FROM tasks
             WHERE ($1::text IS NULL OR status = $1)
               AND ($2::text IS NULL OR priority = $2)
               AND (
                    $3::text IS NULL
                    OR project ILIKE '%' || $3 || '%'
               )
             ORDER BY created_at DESC`,
            [
                status || null,
                priority || null,
                project || null,
            ]
        );

        res.json(result.rows);
    } catch (error) {
        next(error);
    }
});

// Получение одной задачи
app.get('/api/tasks/:id', async (req, res, next) => {
    try {
        if (!isUuid(req.params.id)) {
            return res.status(400).json({
                message: 'Некорректный id задачи',
            });
        }

        const result = await pool.query(
            `SELECT
                id,
                title,
                description,
                project,
                status,
                priority,
                due_date::text AS "dueDate",
                created_at AS "createdAt",
                updated_at AS "updatedAt"
             FROM tasks
             WHERE id = $1`,
            [req.params.id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                message: 'Задача не найдена',
            });
        }

        res.json(result.rows[0]);
    } catch (error) {
        next(error);
    }
});

// Создание задачи
app.post('/api/tasks', async (req, res, next) => {
    try {
        const errors = validateTask(req.body);

        if (errors.length > 0) {
            return res.status(400).json({
                message: 'Ошибка проверки данных',
                errors,
            });
        }

        const id = randomUUID();

        const title = req.body.title.trim();
        const project = req.body.project.trim();
        const description = req.body.description ?? '';
        const status = req.body.status ?? 'Нужно сделать';
        const priority = req.body.priority ?? 'Средний';
        const dueDate = req.body.dueDate || null;

        const result = await pool.query(
            `INSERT INTO tasks (
                id,
                title,
                project,
                description,
                status,
                priority,
                due_date
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING
                id,
                title,
                description,
                project,
                status,
                priority,
                due_date::text AS "dueDate",
                created_at AS "createdAt",
                updated_at AS "updatedAt"`,
            [
                id,
                title,
                project,
                description,
                status,
                priority,
                dueDate,
            ]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        next(error);
    }
});

// Частичное изменение задачи
app.patch('/api/tasks/:id', async (req, res, next) => {
    try {
        if (!isUuid(req.params.id)) {
            return res.status(400).json({
                message: 'Некорректный id задачи',
            });
        }

        const errors = validateTask(req.body, true);

        if (errors.length > 0) {
            return res.status(400).json({
                message: 'Ошибка проверки данных',
                errors,
            });
        }

        const currentResult = await pool.query(
            `SELECT
                id,
                title,
                description,
                project,
                status,
                priority,
                due_date::text AS "dueDate"
             FROM tasks
             WHERE id = $1`,
            [req.params.id]
        );

        if (currentResult.rowCount === 0) {
            return res.status(404).json({
                message: 'Задача не найдена',
            });
        }

        const current = currentResult.rows[0];

        const title = req.body.title !== undefined
            ? req.body.title.trim()
            : current.title;

        const project = req.body.project !== undefined
            ? req.body.project.trim()
            : current.project;

        const description = req.body.description !== undefined
            ? req.body.description
            : current.description;

        const status = req.body.status ?? current.status;
        const priority = req.body.priority ?? current.priority;

        const dueDate = req.body.dueDate !== undefined
            ? req.body.dueDate || null
            : current.dueDate;

        const result = await pool.query(
            `UPDATE tasks
             SET
                title = $1,
                project = $2,
                description = $3,
                status = $4,
                priority = $5,
                due_date = $6,
                updated_at = NOW()
             WHERE id = $7
             RETURNING
                id,
                title,
                description,
                project,
                status,
                priority,
                due_date::text AS "dueDate",
                created_at AS "createdAt",
                updated_at AS "updatedAt"`,
            [
                title,
                project,
                description,
                status,
                priority,
                dueDate,
                req.params.id,
            ]
        );

        res.json(result.rows[0]);
    } catch (error) {
        next(error);
    }
});

// Удаление задачи
app.delete('/api/tasks/:id', async (req, res, next) => {
    try {
        if (!isUuid(req.params.id)) {
            return res.status(400).json({
                message: 'Некорректный id задачи',
            });
        }

        const result = await pool.query(
            'DELETE FROM tasks WHERE id = $1',
            [req.params.id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                message: 'Задача не найдена',
            });
        }

        res.status(204).send();
    } catch (error) {
        next(error);
    }
});

// Неизвестный endpoint
app.use((req, res) => {
    res.status(404).json({
        message: 'Endpoint не найден',
    });
});

// Общая обработка ошибок
app.use((error, req, res, next) => {
    console.error(error);

    // Ошибка некорректного JSON
    if (
        error instanceof SyntaxError &&
        error.status === 400 &&
        'body' in error
    ) {
        return res.status(400).json({
            message: 'Некорректный JSON',
        });
    }

    const badDataCodes = [
        '22P02',
        '22007',
        '22008',
        '23502',
        '23514',
    ];

    if (badDataCodes.includes(error.code)) {
        return res.status(400).json({
            message: 'База данных отклонила переданные данные',
        });
    }

    res.status(500).json({
        message: 'Внутренняя ошибка сервера',
    });
});

app.listen(PORT, () => {
    console.log(`TaskFlow API: http://localhost:${PORT}`);
});