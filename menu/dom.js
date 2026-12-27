export function create(tag, name = '', ...children) {
    const element = document.createElement(tag);
    if (name) element.className = name;
    element.append(...children);
    return element;
}

export function createButton(text, onClick) {
    const button = create('button', 'entry', text);
    button.type = 'button';
    button.addEventListener('click', onClick);
    return button;
}