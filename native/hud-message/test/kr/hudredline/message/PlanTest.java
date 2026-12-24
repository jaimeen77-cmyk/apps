package kr.hudredline.message;
import android.Manifest; import android.content.*; import android.database.*; import android.net.*; import android.os.Looper; import android.provider.CalendarContract; import java.nio.file.*; import java.time.*; import java.util.*; import java.util.concurrent.TimeUnit;
import org.json.*; import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.*; import org.robolectric.shadows.*;
import static org.junit.Assert.*;
/** The calendar's days as the phone sends them, and when. With OUT set: what it sends, for the car's side. */
@RunWith(RobolectricTestRunner.class) @Config(sdk=34,manifest=Config.NONE)
public class PlanTest {
 static final ZoneId Z=ZoneId.of("Asia/Seoul"); static List<Object[]> rows=new ArrayList<>(); static Uri asked; static String where;
 public static class Cal extends ContentProvider { public boolean onCreate(){return true;} public String getType(Uri u){return null;} public Uri insert(Uri u,ContentValues v){return null;} public int delete(Uri u,String s,String[] a){return 0;} public int update(Uri u,ContentValues v,String s,String[] a){return 0;}
  public Cursor query(Uri u,String[] p,String s,String[] a,String o){asked=u;where=s;MatrixCursor c=new MatrixCursor(p);for(Object[] r:rows)c.addRow(r);return c;} }
 static long at(int d,int h,int m){return LocalDate.of(2026,12,24).plusDays(d).atTime(h,m).atZone(Z).toInstant().toEpochMilli();}
 static void timed(String t,long b,long e,Integer status,int self){rows.add(new Object[]{b,e,0,t,0,0,status,self});}
 static void all(String t,int from,int to){long j=LocalDate.of(2026,12,24).toEpochDay()+2440588;rows.add(new Object[]{LocalDate.of(2026,12,24).plusDays(from).atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli(),LocalDate.of(2026,12,24).plusDays(to+1).atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli(),1,t,(int)(j+from),(int)(j+to),null,0});}
 Context c; @Before public void up(){rows.clear();Car.sent.clear();Car.plan=Car.OK;c=RuntimeEnvironment.getApplication();Robolectric.setupContentProvider(Cal.class,CalendarContract.AUTHORITY);}
 static String day(JSONArray a,int i)throws Exception{StringBuilder s=new StringBuilder();JSONArray l=a.getJSONObject(i).getJSONArray("l");for(int k=0;k<l.length();k++)s.append(l.getJSONObject(k).getString("h")).append(' ').append(l.getJSONObject(k).getString("s")).append('|');return s.toString();}
 @Test public void days()throws Exception{
  all("크리스마스 이브",0,0);all("크리스마스",1,1);all("여행",3,5);timed("저녁 약속",at(0,19,0),at(0,21,0),1,0);timed("팀 회의",at(0,10,30),at(0,11,30),null,1);timed("취소됨",at(0,12,0),at(0,13,0),2,0);timed("거절함",at(0,12,0),at(0,13,0),1,2);
  timed("야간 근무",at(1,22,0),at(2,7,0),1,0);timed("자정까지",at(6,20,0),at(7,0,0),1,0);timed("어제 끝",at(-1,22,0),at(0,0,0),1,0);timed("순간",at(7,0,0),at(7,0,0),1,0);timed(null,at(7,9,0),at(7,10,0),1,0);timed("다음 주 뒤",at(8,9,0),at(8,10,0),1,0);
  JSONArray a=Plan.read(c,at(0,8,0),Z);assertEquals(8,a.length());
  assertEquals("10:30 팀 회의|19:00 저녁 약속| 크리스마스 이브|",day(a,0));assertEquals("22:00 야간 근무| 크리스마스|",day(a,1));assertEquals("~07:00 야간 근무|",day(a,2));for(int i=3;i<6;i++)assertEquals(" 여행|",day(a,i));assertEquals("20:00 자정까지|",day(a,6));assertEquals("00:00 순간|09:00 |",day(a,7));
  assertEquals(at(0,0,0),a.getJSONObject(0).getLong("f"));assertEquals(at(1,0,0),a.getJSONObject(0).getLong("t"));assertEquals(at(1,0,0),a.getJSONObject(1).getJSONArray("l").getJSONObject(0).getLong("e")>at(1,23,0)?at(1,0,0):0);assertEquals("visible=1",where);
  List<String> u=asked.getPathSegments();assertTrue(Long.parseLong(u.get(u.size()-2))<at(0,0,0)&&Long.parseLong(u.get(u.size()-1))>at(8,0,0));
  for(int i=0;i<40;i++)timed("x"+i,at(0,12,i),at(0,13,0),1,0);assertEquals(Plan.PER_DAY,Plan.read(c,at(0,8,0),Z).getJSONObject(0).getJSONArray("l").length());
  String out=System.getenv("OUT");if(out!=null)Files.write(Paths.get(out),a.toString().getBytes("UTF-8"));}
 void go(long ms){Shadows.shadowOf(Looper.getMainLooper()).idleFor(ms,TimeUnit.MILLISECONDS);}
 @Test public void when(){
  Plan p=new Plan(c,new Link(c));p.listen();p.nudge();go(5000);assertTrue("no permission: nothing",Car.sent.isEmpty());
  Shadows.shadowOf(RuntimeEnvironment.getApplication()).grantPermissions(Manifest.permission.READ_CALENDAR);go(400000);p.nudge();go(2000);assertEquals("[plan]",Car.sent.toString());p.nudge();go(2000);assertEquals("not again at once",1,Car.sent.size());
  c.getContentResolver().notifyChange(CalendarContract.CONTENT_URI,null);go(1000);c.getContentResolver().notifyChange(CalendarContract.CONTENT_URI,null);go(6000);assertEquals("a change, once",2,Car.sent.size());
  Car.plan=3;ConnectivityManager m=c.getSystemService(ConnectivityManager.class);for(ConnectivityManager.NetworkCallback k:Shadows.shadowOf(m).getNetworkCallbacks())k.onAvailable(ShadowNetwork.newInstance(5));go(4000);assertEquals(3,Car.sent.size());go(1000000);assertEquals("five more tries, then none",8,Car.sent.size());
  Car.prefs(c).edit().putBoolean("plan",false).commit();c.getContentResolver().notifyChange(CalendarContract.CONTENT_URI,null);go(9000);assertEquals(8,Car.sent.size());
  p.close();assertTrue(Shadows.shadowOf(m).getNetworkCallbacks().isEmpty());}
}
