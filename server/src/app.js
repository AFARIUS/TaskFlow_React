import express from 'express';
import { randomUUID } from 'node:crypto';

const app = express();
const PORT = 3000;

app.use(express.json());

const tasks = [
    {
        id: '11111111-1111-4111-8111-111111111111',
        title: 'Подготовить макет главной страницы',
        project: 'Учебный проект',
        description: 'Создать первоначальный макет интерфейса.',
        status: 'В работе',
        priority: 'Высокий',
        dueDate: '2026-09-20',
    },
    {
        id: '22222222-2222-4222-8222-222222222222',
        title: 'Разобраться с состоянием React',
        project: 'Обучение',
        description: 'Изучить useState и useEffect.',
        status: 'Нужно сделать',
        priority: 'Средний',
        dueDate: '2026-09-22',
    },
    {
        id: '33333333-3333-4333-8333-333333333333',
        title: 'Оформить README проекта',
        project: 'Учебный проект',
        description: 'Добавить описание и инструкции запуска.',
        status: 'Готово',
        priority: 'Низкий',
        dueDate: '2026-09-18',
    },
];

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

function validateTask(data, partial = false) {
    const errors = [];

    if (!partial || data.title !== undefined) {
        if (typeof data.title !== 'string' || !data.title.trim()) {
            errors.push('Поле title обязательно');
        }
    }

    if (!partial || data.project !== undefined) {
        if (typeof data.project !== 'string' || !data.project.trim()) {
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
        if (!/^\d{4}-\d{2}-\d{2}$/.test(data.dueDate)) {
            errors.push('Поле dueDate должно иметь формат YYYY-MM-DD');
        }
    }

    if (
        data.description !== undefined &&
        typeof data.description !== 'string'
    ) {
        errors.push('Поле description должно быть строкой');
    }

    if (partial && Object.keys(data).length === 0) {
        errors.push('Передайте хотя бы одно поле для изменения');
    }

    return errors;
}

function isUuid(value) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', });
});

app.get('/api/tasks', (req, res) => {
    const { status, priority, project } = req.query;

    const filteredTasks = tasks.filter((task) => {
        const matchesStatus = !status || task.status === status;

        const matchesPriority = !priority || task.priority === priority;
        const matchesProject = !project || task.project.toLowerCase().includes(project.toLowerCase());

        return matchesStatus && matchesPriority && matchesProject;
    });

    res.json(filteredTasks);
});

app.get('/api/tasks/:id', (req, res) => {
    if (!isUuid(req.params.id)) {
        return res.status(400).json({
            message: 'Некорректный id задачи',
        });
    }

    const task = tasks.find(
        (item) => item.id === req.params.id
    );

    if (!task) {
        return res.status(404).json({
            message: 'Задача не найдена',
        });
    }

    res.json(task);
});

app.post('/api/tasks', (req, res) => {
    const errors = validateTask(req.body);

    if (errors.length > 0) {
        return res.status(400).json({
            message: 'Ошибка проверки данных',
            errors,
        });
    }

    const newTask = {
        id: randomUUID(),
        title: req.body.title.trim(),
        project: req.body.project.trim(),
        description: req.body.description ?? '',
        status: req.body.status ?? 'Нужно сделать',
        priority: req.body.priority ?? 'Средний',
        dueDate: req.body.dueDate || null,
    };

    tasks.unshift(newTask);

    res.status(201).json(newTask);
});

app.patch('/api/tasks/:id', (req, res) => {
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

    const taskIndex = tasks.findIndex(
        (task) => task.id === req.params.id
    );

    if (taskIndex === -1) {
        return res.status(404).json({
            message: 'Задача не найдена',
        });
    }

    tasks[taskIndex] = {
        ...tasks[taskIndex],
        ...req.body,
    };

    res.json(tasks[taskIndex]);
});

app.delete('/api/tasks/:id', (req, res) => {
    if (!isUuid(req.params.id)) {
        return res.status(400).json({
            message: 'Некорректный id задачи',
        });
    }

    const taskIndex = tasks.findIndex(
        (task) => task.id === req.params.id
    );

    if (taskIndex === -1) {
        return res.status(404).json({
            message: 'Задача не найдена',
        });
    }

    tasks.splice(taskIndex, 1);

    res.status(204).end();
});

app.use((req, res) => {
    res.status(404).json({
        message: 'Endpoint не найден',
    });
});

app.use((error, req, res, next) => {
    console.error(error);

    res.status(500).json({
        message: 'Внутренняя ошибка сервера',
    });
});

app.listen(PORT, () => {
    console.log(`TaskFlow API: http://localhost:${PORT}`);
});