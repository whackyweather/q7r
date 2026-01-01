const WEB = /^https?:\/\/[^\s/?#]+\S*$/i;

export const isWebLink = link => typeof link === 'string' && WEB.test(link);
