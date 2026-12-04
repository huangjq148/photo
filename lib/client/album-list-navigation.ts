export const albumListOriginParam = "fromAlbums";

type ScrollPosition = { search: string; top: number };
let albumVisit: { id: string; position: ScrollPosition } | undefined;
let pendingReturn: ScrollPosition | undefined;

function listScrollContainer() {
  return window.matchMedia("(min-width: 1024px)").matches ? null : document.getElementById("main-content");
}

export function rememberAlbumListPosition(id: string, search: string) {
  const position = { search, top: listScrollContainer()?.scrollTop ?? window.scrollY };
  albumVisit = { id, position };
  window.history.replaceState({ albumListPosition: position }, "");
}

export function returnToAlbumList(id: string, search: string) {
  if (albumVisit?.id === id && albumVisit.position.search === search) {
    pendingReturn = albumVisit.position;
  }
  albumVisit = undefined;
}

export function restoreAlbumListPosition(search: string) {
  const position = pendingReturn ?? (window.history.state?.albumListPosition as ScrollPosition | undefined);
  pendingReturn = undefined;
  albumVisit = undefined;
  if (!position || position.search !== search) return;

  const container = listScrollContainer();
  if (container) container.scrollTop = position.top;
  else window.scrollTo({ top: position.top, behavior: "instant" });
}
