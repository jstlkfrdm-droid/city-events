console.log('app.js підключено успішно!');

const events = [
    { title: 'Виставка сучасного мистецтва "Світло"', category: 'Мистецтво', date: '2026-12-12' },
    { title: 'Фестиваль вуличного кіно', category: 'Кіно', date: '2026-12-15' },
    { title: 'Ретроспектива: Космічна одіссея 2001 року', category: 'Кіно', date: '2026-12-18' },
    { title: 'Вистава просто неба "Лісова пісня"', category: 'Театр', date: '2026-12-20' }
];

const categoryClasses = {
    'Мистецтво': 'art',
    'Кіно': 'cinema',
    'Театр': 'theatre'
};

const placeholder = document.querySelector('#events-list .placeholder');
if (placeholder) {
    placeholder.remove();
}

const listContainer = document.querySelector('#events-list');
const eventsCount = document.querySelector('#events-count');
const filterContainer = document.querySelector('#category-filters');

// крок 2. вибираємо форму та її поля
const form = document.querySelector('#event-form');
const titleInput = document.querySelector('#event-title');
const categorySelect = document.querySelector('#event-category');
const dateInput = document.querySelector('#new-event-date');
const titleError = document.querySelector('#title-error');

// активний фільтр: 'all' або назва категорії
let currentFilter = 'all';

function formatDate(isoDate) {
    const [year, month, day] = isoDate.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('uk-UA', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    });
}

function renderEvents(list) {
    listContainer.innerHTML = '';

    list.forEach(event => {
        const card = document.createElement('article');
        const title = document.createElement('h3');
        const category = document.createElement('p');
        const date = document.createElement('p');

        title.textContent = event.title;
        category.textContent = event.category;
        date.textContent = formatDate(event.date);

        card.dataset.category = event.category;
        card.dataset.date = event.date;

        const cssClass = categoryClasses[event.category] || 'other';
        card.classList.add('event', cssClass);
        category.classList.add('badge', `badge-${cssClass}`);
        date.classList.add('event-date');

        card.append(title, category, date);
        listContainer.append(card);
    });
}

// крок 6. перемальовуємо список з урахуванням фільтра
function updateView() {
    const visible = currentFilter === 'all'
        ? events
        : events.filter(event => event.category === currentFilter);

    renderEvents(visible);

    eventsCount.textContent = currentFilter === 'all'
        ? `Усього подій: ${events.length}`
        : `Показано подій: ${visible.length} з ${events.length}`;
}

function setActiveFilter() {
    filterContainer.querySelectorAll('.filter-btn').forEach(button => {
        const isActive = button.dataset.filter === currentFilter;
        button.classList.toggle('active', isActive);
        button.setAttribute('aria-pressed', String(isActive));
    });
}

// крок 8. додаткова валідація title через setCustomValidity()
function validateTitle() {
    titleInput.setCustomValidity('');

    let message = '';
    if (titleInput.validity.valueMissing) {
        message = 'Введіть назву події';
    } else if (titleInput.validity.patternMismatch || titleInput.value.trim().length < 3) {
        message = 'Назва має містити щонайменше 3 символи';
    }

    titleInput.setCustomValidity(message);
    titleError.textContent = message;
    titleInput.classList.toggle('invalid', message !== '');
}

titleInput.addEventListener('input', validateTitle);
titleInput.addEventListener('invalid', validateTitle);

form.addEventListener('submit', event => {
    // крок 3. скасовуємо перезавантаження сторінки
    event.preventDefault();

    // крок 4. зчитуємо значення полів
    const title = titleInput.value.trim();
    const category = categorySelect.value;
    const date = dateInput.value;

    // крок 5. додаємо нову подію в масив
    events.push({ title, category, date });

    currentFilter = 'all';
    setActiveFilter();
    updateView();

    // крок 7. очищаємо форму
    form.reset();
    titleInput.setCustomValidity('');
    titleError.textContent = '';
    titleInput.classList.remove('invalid');
    titleInput.focus();
});

// крок 9. делегування: один обробник кліку на контейнер кнопок-фільтрів
filterContainer.addEventListener('click', event => {
    const button = event.target.closest('.filter-btn');
    if (!button) {
        return;
    }

    currentFilter = button.dataset.filter;
    setActiveFilter();
    updateView();
});

updateView();