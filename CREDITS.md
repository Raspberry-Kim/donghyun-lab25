# 동현맅™: 출처·이용 안내

동현맅은 비상업적 취미 작품이다. [동현잠](https://github.com/Raspberry-Kim/donghyun-lab23)의 틀(연필 화면, 계기판, 동현랭 출전 규약, 저장·불러오기) 위에 전장 다섯과 무기 넷, 병사 수만 명이 움직이는 엔진을 새로 지었다. 어느 한 게임을 옮긴 것이 아니다.

## 시리즈에서 가져온 것

- 연필 선과 종이(`src/sketch.js`)는 [동현스](https://github.com/Raspberry-Kim/donghyun-lab21)의 연필 엔진이다.
- 화면의 틀, 출전·메뉴·저장(`src/app.js`), 입력(`src/input.js`)은 동현잠의 것을 동현맅에 맞게 고쳐 썼다. 게임패드(`src/gamepad.js`), 꽃비(`src/petals.js`), 효과음 합성(`src/sfx.js`)은 동현잠의 것 그대로다.
- 전장과 무기를 판 위에서 고르는 방식은 동현스에서 왔다.
- 대호김종서함은 [동현항](https://github.com/Raspberry-Kim/donghyun-lab17)에 나오는 그 함이다.

## 동현맅이 새로 만든 것

- 게임 엔진(`src/game.js`): 네모 칸 지형과 길 찾기, 병사 한 명 한 명, 폭발과 성벽 피해, 무기 넷의 조작, 자동 조종.
- 전장 다섯과 무기 넷(`src/level.js`), 그림(`src/art.js`), 화면(`src/render.js`), 동현랭 출전 규약과 예제(`src/examples.js`), 문서, 시험.
- 그림 파일은 쓰지 않았다. 성벽, 망루, 누각, 목책, 군선, 무기, 폭발, 종이의 결은 쪽이 열릴 때 코드가 연필 선을 그어 만든다.
- 동현랭 실행기(`src/donghyun.js`)는 [동현랭 저장소](https://github.com/Raspberry-Kim/donghyun-lang)의 v1.55를 고치지 않고 썼다.
- 다른 게임의 그림·음악·효과음·글·자료·코드는 쓰지 않았다.

## 역사와 무기의 출처

전장의 시기와 장소, 적과 아군의 병력 규모는 사료와 사전에 근거를 두고 있고, 병력 규모를 찾지 못한 것은 게임에서 정했다. 무기의 종류와 구경, 쓰는 방식은 공개 자료를 따랐고, 폭발 반지름·발사 간격·탄 수는 게임 값이다. 자료의 주소는 페이지의 ‘모델과 출처’ 탭에 있다.

## 승리 팡파르와 꽃비

- 다섯 전장을 모두 지키면 팡파르가 울리고 꽃비가 내린다. 동현삼·동현항·동현스·동현촙·동현잠의 승리 연출을 옮긴 것이다.
- 선율은 에드워드 엘가의 「위풍당당 행진곡」 1번(Op. 39 No. 1, 1901년 작곡·출판)의 트리오 첫 줄이다. 악보는 공공 영역이다([IMSLP의 작품 면](https://imslp.org/wiki/Pomp_and_Circumstance_March_No.1,_Op.39_No.1_(Elgar,_Edward))).
- 녹음이나 연주 음원을 쓰지 않았다. 음높이와 박자를 `src/sfx.js`에 적고 브라우저에서 합성한다.

## 포동이

머리글의 포동이는 동현 시리즈의 말티즈다. 포동이의 이름과 모습에 대한 권리는 MIT 코드 라이선스와 별개로 만든 사람에게 있다. 코드를 가져다 쓸 때 이 그림과 이름은 바꿔 쓰기를 권한다.

## 글꼴

검은고딕 Black Han Sans · Pretendard · 나눔고딕코딩 · 개구 Gaegu — SIL Open Font License 1.1 (`licenses/`). 게임 화면의 글은 손글씨 글꼴 Gaegu에서 쓰는 글자만 추려 담았다. ‘맅’은 검은고딕과 개구에 없는 글자라, 같은 글꼴의 ㄹ·ㅣ·ㅌ 윤곽을 모아 한 글자짜리 글꼴로 따로 만들었다(`fonts/DonghyunRit-*.woff2`, `licenses/DonghyunRit-NOTE.txt`).

## 라이선스

동현맅 코드·문서: MIT (`LICENSE`). 동현랭 실행기: MIT (`licenses/DONGHYUN-MIT.txt`).
