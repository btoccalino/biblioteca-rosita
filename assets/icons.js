"use strict";
window.rositaIcon = (name, cls="") => {
  const shapes={
    search:'<circle cx="10.8" cy="10.8" r="6.4"/><path d="m16 16 4.2 4.2"/>',
    book:'<path d="M12 7c-2.5-2.3-5.5-3-9-2.2v13.6c3.5-.8 6.5-.1 9 2.2 2.5-2.3 5.5-3 9-2.2V4.8C17.5 4 14.5 4.7 12 7zm0 0v13.6"/>',
    shelves:'<path d="M3 4h18v16H3zM3 12h18M6 5.7v4.4m3-4.4v4.4m4-4.4v4.4m3-4.4 1 4.4M6 14v4m4-4v4m3-4v4m3-4v4"/>',
    list:'<path d="M8 6h12M8 12h12M8 18h12"/><path d="M4 6h.1M4 12h.1M4 18h.1" stroke-width="3"/>',
    grid:'<rect x="4" y="4" width="6" height="6" rx=".8"/><rect x="14" y="4" width="6" height="6" rx=".8"/><rect x="4" y="14" width="6" height="6" rx=".8"/><rect x="14" y="14" width="6" height="6" rx=".8"/>',
    bag:'<path d="M5 8h14l1 12H4L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/>',
    pin:'<path d="M19 10c0 5-7 10.5-7 10.5S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.2"/>',
    filter:'<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.5" fill="var(--paper)"/><circle cx="15" cy="17" r="2.5" fill="var(--paper)"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    check:'<path d="m5 12 4 4L19 6"/>',
    x:'<path d="m6 6 12 12M18 6 6 18"/>',
    copy:'<rect x="8" y="8" width="12" height="12" rx="1.5"/><path d="M16 8V4H4v12h4"/>',
    print:'<path d="M7 7V3h10v4M7 17H4V9h16v8h-3M7 14h10v7H7zM16.5 11h.1"/>',
    left:'<path d="m14 5-7 7 7 7"/>',
    right:'<path d="m10 5 7 7-7 7"/>',
    up:'<path d="m5 14 7-7 7 7"/>',
    home:'<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3z"/>',
    bookmark:'<path d="M6 3h12v18l-6-4-6 4z"/>',
    clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
    user:'<circle cx="12" cy="8" r="3.3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/>',
    star:'<path d="m12 3 2.6 5.8 6.4.7-4.8 4.4 1.4 6.3-5.6-3.2-5.6 3.2 1.4-6.3L3 9.5l6.4-.7z"/>',
    feather:'<path d="M4 20 16 8M9 15l-1-5C14 2 20 4 20 4s2 6-6 12l-5-1Z"/>',
    compass:'<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    science:'<path d="M9 3h6M10 3v7l-5.6 8A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.6-3L14 10V3M8 15h8"/>',
    column:'<path d="M3 8h18L12 3 3 8ZM5 20h14M7 10v8m5-8v8m5-8v8"/>',
    checklist:'<path d="M9 6h11M9 12h11M9 18h11M3.5 5.5 5 7l2.5-3M3.5 11.5 5 13l2.5-3M3.5 17.5 5 19l2.5-3"/>',
    switch:'<path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4"/>',
    flower:'<path d="M12 10C7 2 2.8 8 8.7 11.5 1.2 12.5 5.3 19 10.5 15.6 9.7 23 16.3 22 14.6 15.1 20 19 22 12 15.2 11.1 21.1 6.7 16.2 2.1 12 10Z"/><circle cx="12" cy="12" r="1.9"/>',
    note:'<path d="M5 3h14v15l-4 3H5zM9 8h6M9 12h6m0 9v-4h4"/>',
    lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
    heart:'<path d="M12 20 4.8 12.6a4.4 4.4 0 0 1 6.2-6.2l1 1 1-1a4.4 4.4 0 0 1 6.2 6.2z"/>'
  };
  if(!Object.hasOwn(shapes,name)) console.warn("Unknown library icon:",name);
  return '<svg class="icon '+cls+'" aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+(shapes[name]||shapes.book)+'</svg>';
};
