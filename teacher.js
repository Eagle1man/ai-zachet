/* Ведомость: загрузка файлов результатов и экспорт CSV. Без библиотек. */
(function () {
  'use strict';

  var rows = [];

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function gradeFor(total) {
    if (total >= 90) return 'отлично';
    if (total >= 75) return 'хорошо';
    if (total >= 60) return 'удовлетворительно';
    return 'неудовлетворительно';
  }

  function render() {
    var tbody = $('table').querySelector('tbody');
    tbody.innerHTML = '';
    rows.forEach(function (r, i) {
      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td>' + esc(r.fio) + '</td>' +
        '<td>' + esc(r.group) + '</td>' +
        '<td>' + esc(r.track) + '</td>' +
        '<td><input type="number" min="0" max="32" value="' + r.a + '" data-i="' + i + '" data-f="a" style="width:70px"></td>' +
        '<td><input type="number" min="0" max="40" value="' + r.b + '" data-i="' + i + '" data-f="b" style="width:70px"></td>' +
        '<td><input type="number" min="0" max="28" value="' + r.c + '" data-i="' + i + '" data-f="c" style="width:70px"></td>' +
        '<td><strong>' + r.total + '</strong></td>' +
        '<td>' + esc(gradeFor(r.total)) + '</td>';
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll('input[data-f]').forEach(function (input) {
      input.addEventListener('change', function () {
        var i = Number(input.getAttribute('data-i'));
        var f = input.getAttribute('data-f');
        var v = Math.max(0, Number(input.value) || 0);
        rows[i][f] = v;
        rows[i].total = rows[i].a + rows[i].b + rows[i].c;
        render();
      });
    });

    var n = rows.length;
    var avg = n ? (rows.reduce(function (s, r) { return s + r.total; }, 0) / n) : 0;
    var dist = { 'отлично': 0, 'хорошо': 0, 'удовлетворительно': 0, 'неудовлетворительно': 0 };
    rows.forEach(function (r) { dist[gradeFor(r.total)]++; });
    $('summary').innerHTML =
      '<p><strong>Работ:</strong> ' + n + ' · <strong>Средний балл:</strong> ' + avg.toFixed(1) + '</p>' +
      '<p>отлично — ' + dist['отлично'] + ' · хорошо — ' + dist['хорошо'] +
      ' · удовлетворительно — ' + dist['удовлетворительно'] + ' · неудовлетворительно — ' + dist['неудовлетворительно'] + '</p>';
    $('summaryCard').hidden = n === 0;
    $('csvBtn').disabled = n === 0;
    $('clearBtn').disabled = n === 0;
  }

  function addFiles(fileList) {
    var pending = Array.prototype.slice.call(fileList);
    var loaded = 0;
    var errors = [];
    pending.forEach(function (file) {
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var data = JSON.parse(String(reader.result));
          var res = data.result || {};
          rows.push({
            fio: data.fio || 'Без имени',
            group: data.group || '',
            track: data.track || '',
            a: Number(res.a) || 0,
            b: Number(res.b) || 0,
            c: Number(res.c) || 0,
            total: Number(res.total) || 0,
            pct: Number(res.pct) || 0,
            grade: res.grade || gradeFor(Number(res.total) || 0)
          });
        } catch (e) {
          errors.push(file.name);
        }
        loaded++;
        if (loaded === pending.length) finish();
      };
      reader.onerror = function () { errors.push(file.name); loaded++; if (loaded === pending.length) finish(); };
      reader.readAsText(file, 'utf-8');
    });

    function finish() {
      rows.sort(function (x, y) { return x.fio.localeCompare(y.fio, 'ru'); });
      render();
      $('status').textContent = 'Загружено работ: ' + rows.length + (errors.length ? '. Не прочитаны: ' + errors.join(', ') : '');
    }
  }

  function downloadCSV() {
    var head = ['ФИО', 'Группа', 'Направление', 'A', 'B', 'C', 'Итого', 'Процент', 'Оценка'];
    var lines = [head.join(';')];
    rows.forEach(function (r) {
      lines.push([r.fio, r.group, r.track, r.a, r.b, r.c, r.total, r.pct, gradeFor(r.total)]
        .map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(';'));
    });
    var blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'ведомость_зачёт_ИИ.csv';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  $('files').addEventListener('change', function (e) {
    if (e.target.files && e.target.files.length) addFiles(e.target.files);
    e.target.value = '';
  });
  $('csvBtn').addEventListener('click', downloadCSV);
  $('clearBtn').addEventListener('click', function () {
    rows = [];
    render();
    $('status').textContent = '';
  });
})();
