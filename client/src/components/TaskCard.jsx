function getStatusClass(status) {
    if (status === 'Готово') return 'status done';
    if (status === 'В работе') return 'status progress';
    return 'status todo';
}

function formatDate(value) {
    if (!value) return 'Без срока';

    const date = new Date(`${value}T00:00:00`);

    if (Number.isNaN(date.getTime())) {
        return value;
    }

    return new Intl.DateTimeFormat('ru-RU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(date);
}

export default function TaskCard({ task }) {
    return (
        <article className="taskCard">
            <div className="taskMain">
                <div className="taskTopLine">
                    <span className={getStatusClass(task.status)}>{task.status}</span>
                    <span className="priority">{task.priority}</span>
                </div>
                <h3>{task.title}</h3>
                <p>{task.project}</p>
            </div>
            <div className="taskDate">
                <span>Срок</span>
                <strong>{formatDate(task.dueDate)}</strong>
            </div>
        </article>
    );
}
