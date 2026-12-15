export const allowedStatuses = [
    'Нужно сделать',
    'В работе',
    'Готово',
];

export const allowedPriorities = [
    'Низкий',
    'Средний',
    'Высокий',
];

export const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value) {
    return typeof value === 'string' && UUID_PATTERN.test(value);
}

export function validateRegistration(data) {
    const errors = [];

    if (
        typeof data?.name !== 'string' ||
        data.name.trim().length < 2
    ) {
        errors.push('Имя должно содержать минимум 2 символа');
    }

    if (
        typeof data?.email !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())
    ) {
        errors.push('Укажите корректный email');
    }

    if (
        typeof data?.password !== 'string' ||
        data.password.length < 8
    ) {
        errors.push('Пароль должен содержать минимум 8 символов');
    }

    return errors;
}

export function validateLogin(data) {
    const errors = [];

    if (
        typeof data?.email !== 'string' ||
        !data.email.trim()
    ) {
        errors.push('Укажите email');
    }

    if (
        typeof data?.password !== 'string' ||
        !data.password
    ) {
        errors.push('Укажите пароль');
    }

    return errors;
}

export function validateTask(data, partial = false) {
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