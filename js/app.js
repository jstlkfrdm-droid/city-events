// крок 3. перевіряємо чи підключився скрипт
console.log('app.js підключено успішно!');

// дані варіанта 5 (з практикуму 6)
const events = [
    { title: 'Виставка сучасного мистецтва "Світло"', category: 'Мистецтво' },
    { title: 'Фестиваль вуличного кіно', category: 'Кіно' },
    { title: 'Ретроспектива: Космічна одіссея 2001 року', category: 'Кіно' },
    { title: 'Вистава просто неба "Лісова пісня"', category: 'Театр' }
];

// відповідність категорії та css-класу
const categoryClasses = {
    'Мистецтво': 'art',
    'Кіно': 'cinema',
    'Театр': 'theatre'
};

// крок 2. програмно прибираємо статичну заглушку з практикуму 2
const placeholder = document.querySelector('#events-list .placeholder');
if (placeholder) {
    placeholder.remove();
}

// крок 3. вибираємо контейнер і елемент-підсумок
const listContainer = document.querySelector('#events-list');
const eventsCount = document.querySelector('#events-count');

// кроки 4-7. функція рендеру: очищає контейнер і створює по одній картці
// на кожну подію з масиву (article > h3 + p)
function renderEvents(list) {
    listContainer.innerHTML = '';

    list.forEach(event => {
        const card = document.createElement('article');
        const title = document.createElement('h3');
        const category = document.createElement('p');

        title.textContent = event.title;
        category.textContent = event.category;

        // атрибут data-category
        card.dataset.category = event.category;

        // клас за категорією
        const cssClass = categoryClasses[event.category] || 'other';
        card.classList.add('event', cssClass);
        category.classList.add('badge', `badge-${cssClass}`);

        card.append(title, category);
        listContainer.append(card);
    });
}

// крок 8. викликаємо рендер одразу після оголошення
renderEvents(events);

// крок 9. оновлюємо вже наявний елемент-підсумок
eventsCount.textContent = `Усього подій: ${events.length}`;
