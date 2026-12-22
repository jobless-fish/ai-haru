/* 방에 놓는 물건 24개와 GenRank.com 분야 이름표(key). 브라우저와 수집 스크립트가 함께 쓴다. */
export const ITEMS = [
  ['cat', 'animals-cats', '고양이'], ['bird', 'animals-pets', '작은 반려동물'], ['plant', 'animals-plants', '식물'],
  ['person', 'products-fashion-activewear', '운동복'], ['phone', 'products-electronics-phones', '휴대폰'], ['tv', 'products-electronics-tvs', 'TV'],
  ['laptop', 'products-electronics-computers', '노트북'], ['buds', 'products-electronics-audio', '이어폰'], ['bed', 'products-home-mattresses', '매트리스'],
  ['fridge', 'products-home-appliances-major', '냉장고(대형 가전)'], ['coffee', 'products-home-coffee-machines', '커피머신'], ['can', 'products-food-softdrinks', '음료'],
  ['snack', 'products-food-snacks', '과자'], ['cream', 'products-beauty-skincare', '스킨케어'], ['book', 'content-books-fiction', '소설책'],
  ['poster', 'content-music-pop', '팝 가수'], ['piano', 'products-music', '악기'], ['watch', 'products-fashion-watches', '시계'],
  ['shoes', 'products-fashion-shoes', '신발'], ['bag', 'products-fashion-bags', '가방'], ['suitcase', 'products-fashion-luggage', '여행가방'],
  ['car', 'products-vehicles-cars', '자동차'], ['moto', 'products-vehicles-motorcycles', '오토바이'], ['bike', 'products-sports-cycling', '자전거']
].map(([id, key, name]) => ({ id, key, name }));
export const LANGS = ['ko', 'en', 'ja'];
