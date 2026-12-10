# Zdjęcia (Unsplash)

Zdjęcia pobrane z Unsplash (licencja Unsplash), w dwóch rozmiarach (828 i 1920 px, WebP; 1920 przycięte do 1920×1280).
Adres zdjęcia: `https://unsplash.com/photos/<ID>`. Autorzy widnieją na stronie zdjęcia.

| Plik | ID zdjęcia | Gdzie |
|---|---|---|
| linen-*.webp | 1616410731303-6affae095a0a | faktura kart i koperty |
| paper-*.webp | 1659166925474-1706ba9546e4 | jasny papier sekcji |
| roses-garden-*.webp | 1695324105018-15f5ceb81f5d | pas z odliczaniem (białe róże) |
| garden-cosmos-*.webp | 1751450988216-fa86d932a155 | tło pierwszego ekranu (kosmosy) |
| foxglove-*.webp | 1772626041118-c9b7c9a7e64f | Ceremonia (naparstnice) |
| hollyhock-*.webp | 1765877278793-a6479c8cae63 | Przyjęcie (malwy) |
| meadow-lavender-*.webp | 1721916576872-0c57ba8e4d71 | Autobus i nocleg (lawendowa łąka) |
| daisies-*.webp | 1599355721019-21432d222b5e | RSVP (polne stokrotki) |
| peonies-*.webp | 1680562740220-c5683ec03f22 | Prezenty (piwonie) |
| roses-peach-600.webp (jeden rozmiar, kadr 600×760) | 1784563836618-580705c9bd7f | zdjęcie w łuku w otwartej kopercie |
| lace-1-828.webp | 1627012898015-aa708e5c53ee | koronkowa ramka karty kontaktu |

Przykładowa galeria w trybie deweloperskim (src/api/mock.ts) używa foxglove, hollyhock, peonies i daisies.

`envelope/` — własne zasoby koperty i pieczęci (z `design/assets/`): pieczęć, jej połówki i okruchy wosku
(`seal-left/right.webp`, `seal-crumb-*.webp` — animacja pękania), koronka klapki.

`envelope/bg-garden-900.webp`, `envelope/bg-garden-1400.webp` — tło koperty: różowe piwonie w zieleni
(1662891340545-4d655be33dcb) rozmyte już w pliku (żadnych filtrów w przeglądarce).
`envelope/linen-720.webp` — kwadratowy wycinek `linen-*` (1616410731303-6affae095a0a), 720 px, lżejszy dla koperty.
