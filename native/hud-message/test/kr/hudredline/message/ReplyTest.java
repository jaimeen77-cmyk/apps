package kr.hudredline.message;
import android.app.*; import android.content.*; import android.os.*; import android.service.notification.*; import java.util.*; import java.util.concurrent.TimeUnit;
import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.*; import org.robolectric.shadows.*;
import static org.junit.Assert.*;
/** (1.5) A reply through the message's own notification; compiled as CallsTest is. */
@RunWith(RobolectricTestRunner.class) @Config(sdk=34,manifest=Config.NONE)
public class ReplyTest {
 Listener l; static final String K="com.kakao.talk",M="com.samsung.android.messaging"; int code=0;
 @Before public void up(){Car.sent.clear();Car.sames.clear();Car.replies.clear();Car.prefs(RuntimeEnvironment.getApplication()).edit().clear().putBoolean("note",true).commit();l=Robolectric.setupService(Listener.class);l.onListenerConnected();}
 PendingIntent pi(String to,boolean mutable){return PendingIntent.getBroadcast(l,++code,new Intent("reply."+to),mutable?PendingIntent.FLAG_MUTABLE:PendingIntent.FLAG_IMMUTABLE);}
 Notification.Action act(String to,boolean mutable){return new Notification.Action.Builder(null,"답장",pi(to,mutable)).addRemoteInput(new RemoteInput.Builder("words").build()).build();}
 Notification.Builder n(String who,String text){return new Notification.Builder(l,"c").setContentTitle(who).setContentText(text);}
 void post(String pkg,int id,Notification x){String k=((ShadowNotificationListenerService)org.robolectric.shadow.api.Shadow.extract(l)).addActiveNotification(pkg,id,x);for(StatusBarNotification i:l.getActiveNotifications())if(i.getKey().equals(k))l.onNotificationPosted(i);go();}
 void go(){Shadows.shadowOf(Looper.getMainLooper()).idleFor(5,TimeUnit.MILLISECONDS);}
 boolean last(){return Car.replies.get(Car.replies.size()-1);} String token(){return Car.sames.get(Car.sames.size()-1);}
 List<String> got(){go();List<String> o=new ArrayList<>();for(Intent i:Shadows.shadowOf(RuntimeEnvironment.getApplication()).getBroadcastIntents()){Bundle b=RemoteInput.getResultsFromIntent(i);if(b!=null)o.add(i.getAction()+"="+b.getCharSequence("words"));}return o;}
 @Test public void answers(){post(K,1,n("홍길동","어디야").addAction(new Notification.Action.Builder(null,"읽음",pi("read",true)).build()).addAction(act("a",true)).build());assertTrue(last());assertTrue(Reply.send(l,token(),"운전 중이에요"));assertEquals("[reply.a=운전 중이에요]",got().toString());for(String s:Note.last(l,9))assertFalse(s.contains("운전"));}
 @Test public void wearable(){post(K,1,n("홍길동","어디야").extend(new Notification.WearableExtender().addAction(act("w",true))).build());assertTrue(last());assertTrue(Reply.send(l,token(),"네"));assertEquals("[reply.w=네]",got().toString());}
 @Test public void none(){post(K,1,n("홍길동","어디야").build());assertFalse(last());assertFalse(Reply.send(l,token(),"네"));post(K,2,n("홍길동","어디").addAction(act("a",false)).build());assertFalse("an action that takes no text",last());assertFalse(Reply.send(l,"nope","네"));assertTrue(got().isEmpty());}
 /** Two chats: each its own; one notification that turned to another chat: not sent. */
 @Test public void rightChat(){post(K,1,n("홍길동","하나").addAction(act("hong",true)).build());String hong=token();post(K,2,n("김영희","둘").addAction(act("kim",true)).build());assertTrue(Reply.send(l,hong,"네"));assertEquals("[reply.hong=네]",got().toString());post(K,1,n("박철수","셋").addAction(act("park",true)).build());assertFalse(Reply.send(l,hong,"네"));assertTrue(Reply.send(l,token(),"네"));}
 /** Posted again with a new action: told once, answered by the new one. */
 @Test public void again(){post(K,1,n("홍길동","하나").setWhen(5).addAction(act("old",true)).build());int k=Car.sent.size();post(K,1,n("홍길동","하나").setWhen(5).addAction(act("new",true)).build());assertEquals(k,Car.sent.size());assertTrue(Reply.send(l,token(),"네"));assertEquals("[reply.new=네]",got().toString());}
 @Test public void texts(){int i=10;for(String[] s:new String[][]{{"010-1234-5678","어디야","y"},{"+82 10-1234-5678","어디야","y"},{"엄마","저녁 먹었니","y"},{"010-1234-5678","[Web발신]\n예약이 확인되었습니다","n"},{"가게","(광고) 할인","n"},{"은행","[은행] 인증번호 [123456]","n"},{"1588-1234","안녕하세요","n"},{"114","안녕","n"},{"가게","행사 무료수신거부 080-123-4567","n"}}){post(M,i++,n(s[0],s[1]).addAction(act("s",true)).build());assertEquals(s[0]+s[1],s[2].equals("y"),last());}
  post(K,i,n("홍길동","인증번호 알려줘").addAction(act("k",true)).build());assertTrue("KakaoTalk is not looked at so",last());}
 @Test public void off(){Car.prefs(l).edit().putBoolean("reply",false).commit();post(K,1,n("홍길동","어디야").addAction(act("a",true)).build());assertFalse(last());assertFalse(Reply.send(l,token(),"네"));}
 @Test public void trial(){assertTrue(Reply.send(l,Reply.TEST+"1","네"));assertTrue(got().isEmpty());}
}
