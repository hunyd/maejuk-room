# 매죽의 방

국립중앙박물관 ‘사유의 방’을 참고해, 고려청자 상감 매죽문 매병 한 점을 안개 낀 대숲 속에 둔 몰입형 3D 웹 전시입니다.

- 드래그: 회전 / 휠 위: 확대, 휠 아래: 축소 / 모바일: 터치 회전, 두 손가락 확대·축소
- 우측 상단 아이콘: 배경음 재생·일시정지

구현 프롬프트는 [PROMPT.md](PROMPT.md)에 있습니다.

## 구성

- `index.html`, `main.js`: three.js(r170, jsDelivr CDN) 기반. 빌드 과정 없음
- `assets/maebyeong.glb`: 원본 OBJ(23MB)를 glTF + meshopt로 압축하고 컬러 텍스처를 4096px로 줄인 모델
- `assets/maebyeong_normal.jpg`: 원본 노멀맵(8192px)을 2048px로 줄인 것
- `assets/wind.mp3`: 배경음

로컬 실행: `python3 -m http.server` 후 `http://localhost:8000`

## 출처

- 작품 3D 데이터: 국립중앙박물관 e뮤지엄, 청자 상감 매죽문 매병(koo010256), 공공누리
- 배경음: “Leaves in the wind” by [Gravity Sound](https://www.gravitysound.studio/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), via [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Leaves_in_the_wind_(Gravity_Sound).wav). 128kbps MP3로 변환하고 시작·끝에 페이드를 넣음
