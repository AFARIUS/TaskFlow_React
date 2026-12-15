export function errorHandler(error, req, res, next) {
    console.error(error);

    if (
        error instanceof SyntaxError &&
        error.status === 400 &&
        'body' in error
    ) {
        return res.status(400).json({
            message: 'Некорректный JSON',
        });
    }

    if (error.code === '23505') {
        return res.status(409).json({
            message: 'Запись с такими данными уже существует',
        });
    }

    if (error.code === '23503') {
        return res.status(400).json({
            message: 'Нарушена связь данных в базе',
        });
    }

    if (
        error.code === '22P02' ||
        error.code === '22007' ||
        error.code === '22008' ||
        error.code === '23502' ||
        error.code === '23514'
    ) {
        return res.status(400).json({
            message: 'База данных отклонила переданные данные',
        });
    }

    if (error.code) {
        return res.status(500).json({
            message: 'Ошибка базы данных',
        });
    }

    res.status(500).json({
        message: 'Внутренняя ошибка сервера',
    });
}