package kr.hudredline.message;
import android.app.*; import android.content.*; import android.media.AudioManager; import android.os.*; import android.service.notification.*; import java.util.*; import java.util.concurrent.TimeUnit;
import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.*; import org.robolectric.shadows.*;
import static org.junit.Assert.*;
/** Calls and Listener against Robolectric (4.14.1, not in the build): compiled with src/ except Car.java, whose stand-in is here. */
@RunWith(RobolectricTestRunner.class) @Config(sdk=34,manifest=Config.NONE)
public class CallsTest {
 Listener l; AudioManager am; static final String S="com.samsung.android.incallui";
 @Before public void up(){Car.sent.clear();Car.prefs(RuntimeEnvironment.getApplication()).edit().putBoolean("note",true).commit();l=Robolectric.setupService(Listener.class);am=l.getSystemService(AudioManager.class);l.onListenerConnected();}
 void go(long ms){Shadows.shadowOf(Looper.getMainLooper()).idleFor(ms,TimeUnit.MILLISECONDS);}
 void mode(int m){am.setMode(m);go(1);}
 Notification n(String title,boolean cat,boolean fsi,int type){Notification.Builder b=new Notification.Builder(l,"c").setContentTitle(title).setContentText("수신 전화").setOngoing(true);if(cat)b.setCategory(Notification.CATEGORY_CALL);if(fsi)b.setFullScreenIntent(PendingIntent.getActivity(l,0,new Intent("x"),PendingIntent.FLAG_IMMUTABLE),true);Notification x=b.build();if(type!=0)x.extras.putInt("android.callType",type);return x;}
 StatusBarNotification post(String pkg,Notification x){String k=((ShadowNotificationListenerService)org.robolectric.shadow.api.Shadow.extract(l)).addActiveNotification(pkg,7,x);StatusBarNotification s=null;for(StatusBarNotification i:l.getActiveNotifications())if(i.getKey().equals(k))s=i;l.onNotificationPosted(s);go(0);return s;}
 void p(String w){System.out.println(w+": "+Car.sent+" | "+Note.last(l,9));}
 boolean rang(String who){return Car.sent.contains("ring tel "+who);}
 @Test public void early(){post(S,n("홍길동",true,false,0));assertFalse(rang("홍길동"));go(200);am.setMode(AudioManager.MODE_RINGTONE);go(1500);p("early");assertTrue(rang("홍길동"));mode(AudioManager.MODE_IN_CALL);go(4100);p("early2");assertEquals("end tel 홍길동",Car.sent.get(Car.sent.size()-1));}
 /** The user's log: type 2 while it rings, three times, then answered (sound mode 2) or given up (0). */
 @Test public void samsung(){for(int end:new int[]{AudioManager.MODE_IN_CALL,AudioManager.MODE_NORMAL}){Car.sent.clear();mode(AudioManager.MODE_RINGTONE);post(S,n("홍길동",true,false,2));post(S,n("홍길동",true,false,2));go(1500);post(S,n("홍길동",true,true,2));assertTrue(rang("홍길동"));assertFalse(Car.sent.contains("end tel 홍길동"));mode(end);assertEquals("end tel 홍길동",Car.sent.get(Car.sent.size()-1));int k=Car.sent.size();if(end==AudioManager.MODE_IN_CALL)post(S,n("홍길동",true,true,2));go(9000);assertEquals(k,Car.sent.size());}p("samsung");}
 @Test public void samsungEarly(){post(S,n("홍길동",true,false,2));assertTrue(Car.sent.isEmpty());go(200);am.setMode(AudioManager.MODE_RINGTONE);go(1500);assertTrue(rang("홍길동"));}
 @Test public void noCategory(){mode(AudioManager.MODE_RINGTONE);post(S,n("홍길동",false,false,0));p("noCategory");assertTrue(rang("홍길동"));}
 @Test public void none(){am.setMode(AudioManager.MODE_RINGTONE);go(4500);p("none");assertTrue(rang(""));am.setMode(AudioManager.MODE_NORMAL);go(4100);assertEquals("end tel ",Car.sent.get(Car.sent.size()-1));}
 @Test public void lateName(){am.setMode(AudioManager.MODE_RINGTONE);go(4500);post(S,n("홍길동",true,true,1));p("lateName");assertEquals("ring tel 홍길동",Car.sent.get(Car.sent.size()-1));}
 @Test public void unknownDialer(){mode(AudioManager.MODE_RINGTONE);post("com.other.phone",n("홍길동",true,true,1));p("unknown");assertTrue(rang("홍길동"));}
 @Test public void outgoing(){mode(AudioManager.MODE_IN_CALL);post(S,n("홍길동",true,false,2));post(S,n("홍길동",true,false,0));go(9000);p("outgoing");assertTrue(Car.sent.isEmpty());}
 @Test public void missed(){Notification x=new Notification.Builder(l,"c").setContentTitle("부재중 전화").setContentText("홍길동").build();post("com.samsung.android.dialer",x);go(9000);p("missed");assertTrue(Car.sent.isEmpty());}
 @Test public void off(){Car.prefs(l).edit().putBoolean("tel",false).commit();post(S,n("홍길동",true,true,1));am.setMode(AudioManager.MODE_RINGTONE);go(9000);p("off");assertTrue(Car.sent.isEmpty());}
 @Test public void talk(){post("com.kakao.talk",n("홍길동",true,true,1));am.setMode(AudioManager.MODE_RINGTONE);go(5000);p("talk");assertTrue(Car.sent.contains("ring kakao 홍길동"));for(String s:Car.sent)assertFalse(s.contains("tel"));}
 /** (the user) nothing kept unless switched on, and what 1.0 kept goes. */
 @Test public void notes(){assertFalse(Note.last(l,9).isEmpty());Note.set(l,false);assertTrue(Note.last(l,9).isEmpty());assertTrue(Note.unsent(l).isEmpty());post("com.kakao.talk",n("홍길동",true,true,1));assertTrue(Note.last(l,9).isEmpty());assertTrue(Car.sent.contains("ring kakao 홍길동"));Car.prefs(l).edit().putString("log","old").putString("unsent","old").commit();Robolectric.setupService(Listener.class);assertFalse(Car.prefs(l).contains("log")||Car.prefs(l).contains("unsent"));}
 @Test public void messageStill(){Notification x=new Notification.Builder(l,"c").setContentTitle("홍길동").setContentText("안녕").build();post("com.kakao.talk",x);assertEquals("[msg kakao 홍길동]",Car.sent.toString());}
}
