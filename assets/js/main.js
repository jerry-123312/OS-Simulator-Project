// 首頁：自動標示目前導覽列位置、顯示年份
document.querySelectorAll('nav a').forEach(a=>{if(a.href===location.href)a.style.color='#2dd4bf';});
