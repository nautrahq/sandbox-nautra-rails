// A Simple Icons logo in its colour, as an image address.
export const icon = (svg, color) => `data:image/svg+xml,${encodeURIComponent(svg.replace('<svg', `<svg fill="${color}"`))}`;
