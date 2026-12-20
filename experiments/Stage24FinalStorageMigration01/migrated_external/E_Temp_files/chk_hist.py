import sqlite3, datetime
p = r"E:\MarvisData\Marvis\User\oAN1i2YewbMsPoKO8TLBEFcVfdQQ\workspace\conv_0d0ae12fd25143efb9035a0e91db469a\temp\chromehist\History"
c = sqlite3.connect("file:" + p + "?mode=ro", uri=True)
cur = c.cursor()
for q in ["select count(1) from urls", "select count(1) from visits"]:
    try:
        cur.execute(q); print(q, cur.fetchone())
    except Exception as e:
        print(q, "ERR", e)
def t2s(t):
    if not t: return None
    return (datetime.datetime(1601,1,1) + datetime.timedelta(microseconds=t)).strftime("%Y-%m-%d %H:%M:%S")
try:
    cur.execute("select url, visit_count, last_visit_time from urls order by last_visit_time desc limit 8")
    for u, vc, lv in cur.fetchall():
        print(t2s(lv), vc, u[:80])
    cur.execute("select min(last_visit_time), max(last_visit_time) from urls")
    a, b = cur.fetchone(); print("range", t2s(a), t2s(b))
except Exception as e:
    print("ERR", e)
