const WEB = /^https?:\/\/[^\s/?#]+\S*$/i;

export const isWebLink = link => typeof link === 'string' && WEB.test(link);

export const plain = link => {
  if (!URL.canParse(link ?? '')) return '';
  const url = new URL(link);
  return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
};

export const sameLink = (a, b) => plain(a) !== '' && plain(a) === plain(b);
