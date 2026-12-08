/* 동현맅 출전 예제. 동현랭이 출력한 정수를 차례로 읽는다: 첫 정수 = 적 규모(10~100 %, 필수)
   · 둘째 정수 = 시드(1~9999, 선택) · 셋째 정수 = 배경 색(1 미색 · 2 스케치북 흰색, 선택). */
function expression(n){
  if(n===0)return '도옹ㅠ';
  if(n<0)return 'ㅠ '+expression(-n);
  if(n<=10)return '도'+'오'.repeat(n-1)+'옹';
  for(let a=10;a>=2;a--)if(n%a===0)return expression(a)+' '+expression(n/a);
  return '도'+'오'.repeat(n-1)+'옹';
}
const output=(...ns)=>ns.map(n=>'뿡뿡 '+expression(n)+'~뿡뿡뿡').join('~');
const block=(label,...ns)=>'ㅋㅋ '+label+'\n'+output(...ns);
const wrap=a=>['나는 동현이냐?',...a,'동현이구나'].join('\n');
const examples=[
 {id:'basic',title:'01 · 기본 · 적 규모 100',note:'첫 정수 100이 적 규모다. 사료에 적힌 수 그대로 온다. 시드는 7, 종이는 미색이다. 출전을 누른 뒤 판 위에서 전장과 전투장비를 고른다.',
  code:wrap([block('적 규모 100',100)])},
 {id:'seed12',title:'02 · 시드 12',note:'둘째 정수가 시드다. 시드가 바뀌면 적이 몰려오는 자리와 차례, 화살과 돌이 떨어지는 곳이 달라진다. 같은 시드에서 같은 조작을 하면 같은 싸움이 된다.',
  code:wrap([block('적 규모 100',100),block('시드 12',12)])},
 {id:'white',title:'03 · 스케치북 흰색 종이',note:'셋째 정수 2는 스케치북 수준의 흰색 종이다. 셋째를 쓰려면 앞의 둘도 차례로 써야 한다. 종이 색이 바뀌면 그림을 모두 새로 그리느라 잠깐 기다린다.',
  code:wrap([block('적 규모 100',100),block('시드 7',7),block('배경 2 · 스케치북 흰색',2)])},
 {id:'half',title:'04 · 적 규모 50',note:'적과 아군의 수가 모두 절반이 된다. 진주성이라면 일본군 46,500명이다. 화면이 끊기는 기기에서는 이쪽이 낫다.',
  code:wrap([block('적 규모 50',50)])},
 {id:'quarter',title:'05 · 적 규모 25 · 시드 42',note:'넷에 하나만 온다. 전투장비의 조작을 익히기 좋다.',
  code:wrap([block('적 규모 25',25),block('시드 42',42)])},
 {id:'light',title:'06 · 적 규모 10 · 가장 가볍게',note:'가장 작은 규모다. 휴대폰에서 먼저 이 규모로 나서 보자.',
  code:wrap([block('적 규모 10',10)])},
 {id:'seed64',title:'07 · 시드 64 · 흰색 종이',note:'시드 64의 싸움을 흰 종이 위에 그린다.',
  code:wrap([block('적 규모 100',100),block('시드 64',64),block('배경 2 · 스케치북 흰색',2)])},
 {id:'seed900',title:'08 · 적 규모 80 · 시드 900',note:'시드는 1부터 9999까지 쓸 수 있다. 동현랭의 수는 곱셈으로 줄여 쓴다. 900은 10 × 10 × 9다.',
  code:wrap([block('적 규모 80',80),block('시드 900',900)])}
];
