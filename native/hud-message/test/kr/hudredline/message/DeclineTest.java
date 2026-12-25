package kr.hudredline.message;
import android.app.*; import android.content.*; import android.media.AudioManager; import android.os.*; import android.service.notification.*; import android.telecom.TelecomManager; import android.telephony.*; import java.util.*; import java.util.concurrent.TimeUnit;
import org.json.JSONObject; import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.*; import org.robolectric.shadows.*;
import static org.junit.Assert.*;
/** (1.11) A ringing call declined, answered or texted from the car; compiled as CallsTest is. */
@RunWith(RobolectricTestRunner.class) @Config(sdk=34,manifest=Config.NONE,shadows={DeclineTest.Tele.class,DeclineTest.Sms.class})
public class DeclineTest {
 static List<String> did=new ArrayList<>(); static int ends;
 @Implements(TelecomManager.class) public static class Tele extends ShadowTelecomManager{@Implementation public boolean endCall(){did.add("end");return ends==0;}@Implementation public void acceptRingingCall(){did.add("answer");}}
 @Implements(SmsManager.class) public static class Sms extends ShadowSmsManager{@Implementation protected ArrayList<String> divideMessage(String t){return new ArrayList<>(Arrays.asList(t));}@Implementation protected void sendMultipartTextMessage(String to,String from,ArrayList<String> t,ArrayList<PendingIntent> s,ArrayList<PendingIntent> d){did.add("sms "+to+" "+String.join("",t));sent=s.get(s.size()-1);}}
 static PendingIntent sent; Listener l; AudioManager am; int code=0; static final String S="com.samsung.android.incallui",K="com.kakao.talk";
 @Before public void up(){did.clear();ends=0;sent=null;Car.sent.clear();Car.offers.clear();Car.sames.clear();Application a=RuntimeEnvironment.getApplication();Car.prefs(a).edit().clear().putBoolean("note",true).commit();allow("ANSWER_PHONE_CALLS","READ_PHONE_STATE","READ_CALL_LOG","SEND_SMS");l=Robolectric.setupService(Listener.class);am=l.getSystemService(AudioManager.class);l.onListenerConnected();state(0,null);}
 @After public void down(){l.onListenerDisconnected();}
 void allow(String... p){for(String s:p)Shadows.shadowOf(RuntimeEnvironment.getApplication()).grantPermissions("android.permission."+s);}
 void deny(String... p){for(String s:p)Shadows.shadowOf(RuntimeEnvironment.getApplication()).denyPermissions("android.permission."+s);}
 void go(long ms){Shadows.shadowOf(Looper.getMainLooper()).idleFor(ms,TimeUnit.MILLISECONDS);}
 void state(int s,String number){((ShadowTelephonyManager)Shadows.shadowOf(l.getSystemService(TelephonyManager.class))).setCallState(s);Intent i=new Intent(TelephonyManager.ACTION_PHONE_STATE_CHANGED).putExtra("state",s==0?"IDLE":s==1?"RINGING":"OFFHOOK");if(number!=null)i.putExtra("incoming_number",number);l.sendBroadcast(i);am.setMode(s==0?AudioManager.MODE_NORMAL:s==1?AudioManager.MODE_RINGTONE:AudioManager.MODE_IN_CALL);go(1);}
 void post(String pkg,int id,Notification x){String k=((ShadowNotificationListenerService)org.robolectric.shadow.api.Shadow.extract(l)).addActiveNotification(pkg,id,x);for(StatusBarNotification i:l.getActiveNotifications())if(i.getKey().equals(k))l.onNotificationPosted(i);go(1);}
 Notification.Builder n(String who){return new Notification.Builder(l,"c").setContentTitle(who).setContentText("수신 전화").setOngoing(true).setCategory(Notification.CATEGORY_CALL);}
 void ring(String number){state(1,null);post(S,7,n("홍길동").build());state(1,number);}
 JSONObject offer(){return Car.offers.get(Car.offers.size()-1);} String token(){return offer().optString("same");}
 PendingIntent pi(String to){return PendingIntent.getBroadcast(l,++code,new Intent(to),PendingIntent.FLAG_MUTABLE);}
 Boolean act(String t,String what,String words){Boolean[] r={null};Decline.act(l,t,what,words,ok->r[0]=ok);go(1);return r[0];}
 List<String> got(){List<String> o=new ArrayList<>();for(Intent i:Shadows.shadowOf(RuntimeEnvironment.getApplication()).getBroadcastIntents()){Bundle b=RemoteInput.getResultsFromIntent(i);if(b!=null)o.add(i.getAction()+"="+b.getCharSequence("words"));else if("no".equals(i.getAction()))o.add("no");}return o;}
 /** Declined at once, the text after it, to the number the phone gave; the car hears what the phone says of it. */
 @Test public void text()throws Exception{ring("010-1234-5678");JSONObject o=offer();assertTrue(o.getBoolean("decline")&&o.getBoolean("answer")&&o.getBoolean("text")&&!o.has("replies"));assertFalse("the number stays in the phone",o.toString().contains("1234"));String t=token();
  assertEquals(true,act(t,"decline",""));assertEquals("[end]",did.toString());state(0,null);assertEquals("end tel 홍길동",Car.sent.get(Car.sent.size()-1));assertFalse(Car.answered);
  Boolean[] r={null};Decline.act(l,t,"text","곧 전화할게요",ok->r[0]=ok);go(1);assertEquals("[end, sms 010-1234-5678 곧 전화할게요]",did.toString());assertNull("not said before the phone does",r[0]);sent.send(Activity.RESULT_OK);go(1);assertEquals(true,r[0]);for(String s:Note.last(l,20))assertFalse(s,s.contains("1234")||s.contains("전화할"));}
 @Test public void textFails()throws Exception{ring("+82 10-1234-5678");Boolean[] r={null};Decline.act(l,token(),"text","네",ok->r[0]=ok);go(1);assertEquals("declined first","[end, sms +82 10-1234-5678 네]",did.toString());sent.send(SmsManager.RESULT_ERROR_NO_SERVICE);go(1);assertEquals(false,r[0]);}
 @Test public void answer(){ring("01012345678");String t=token();assertEquals(true,act(t,"answer",""));assertEquals("[answer]",did.toString());state(2,null);assertTrue(Car.answered);assertEquals("talked on: never ended",false,act(t,"decline",""));assertEquals(false,act(t,"text","네"));assertEquals(false,act(t,"answer",""));assertEquals("[answer]",did.toString());}
 /** The caller gave up while a text was chosen: nothing to end, the text goes. Another caller rings by then: left alone. */
 @Test public void gaveUp(){ring("01012345678");String t=token();state(0,null);assertNull(act(t,"text","네"));assertEquals("[sms 01012345678 네]",did.toString());did.clear();
  ring("01011112222");String a=token();l.onNotificationRemoved(l.getActiveNotifications()[0]);go(1);state(0,null);state(1,"01099998888");post(S,9,n("김영희").build());assertNotEquals(a,token());act(a,"decline","");assertEquals("[]",did.toString());}
 @Test public void numbers(){for(String s:new String[]{"02-123-4567","1588-1234","080-123-4567","114","070-1234-5678","+1 212 555 0100"})assertFalse(s,Decline.mobile(s));for(String s:new String[]{"010-1234-5678","+821012345678","82 10 1234 5678","011-123-4567"})assertTrue(s,Decline.mobile(s));assertFalse(Decline.mobile(null));
  ring("1588-1234");assertTrue(offer().optBoolean("decline")&&!offer().optBoolean("text"));assertEquals(false,act(token(),"text","네"));assertEquals("declined, no text","[end]",did.toString());}
 @Test public void hidden(){state(1,null);post(S,7,n("발신번호 표시제한").build());go(5000);assertTrue(offer().optBoolean("decline")&&!offer().optBoolean("text"));}
 @Test public void rights(){deny("SEND_SMS");ring("01012345678");assertFalse(offer().optBoolean("text"));state(0,null);deny("ANSWER_PHONE_CALLS");ring("01012345678");assertNull(offer());}
 @Test public void off(){Car.prefs(l).edit().putBoolean("decline",false).commit();ring("01012345678");assertNull(offer());}
 @Test public void refused(){ends=1;ring("01012345678");assertEquals(false,act(token(),"text","네"));assertEquals("not declined: no text","[end]",did.toString());assertEquals(false,act("nope","decline",""));}
 /** No notification at first: the name that comes later is the same call for the car. */
 @Test public void lateName(){state(1,"01012345678");go(4500);String t=token();assertTrue(offer().optBoolean("text"));post(S,7,n("홍길동").build());assertEquals(t,token());assertFalse(Car.sent.toString(),Car.sent.contains("end tel "));}
 @Test public void own(){Phrases.CALL.keep(l,Arrays.asList("나중에요"));ring("01012345678");assertEquals("[\"나중에요\"]",offer().optJSONArray("replies").toString());}
 // ---- KakaoTalk
 Notification chat(String who,String room,String to){return new Notification.Builder(l,"c").setContentTitle(who).setContentText("어디야").setSubText(room).addAction(new Notification.Action.Builder(null,"답장",pi(to)).addRemoteInput(new RemoteInput.Builder("words").build()).build()).build();}
 Notification talk(boolean button){return talk("홍길동",button);}
 Notification talk(String who,boolean button){Notification x=n(who).build();x.extras.putInt("android.callType",1);if(button)x.extras.putParcelable("android.declineIntent",pi("no"));return x;}
 @Test public void talk(){post(K,1,chat("홍길동",null,"hong"));post(K,7,talk(true));assertTrue(offer().optBoolean("decline")&&!offer().optBoolean("answer")&&offer().optBoolean("text"));assertEquals(true,act(token(),"text","네"));assertEquals("[no, hong=네]",got().toString());assertTrue(did.isEmpty());}
 @Test public void talkNoChat(){post(K,1,chat("김철수","가족방","room"));post(K,7,talk("김철수",true));assertTrue("not to a group",offer().optBoolean("decline")&&!offer().optBoolean("text"));assertEquals(true,act(token(),"decline",""));assertEquals("[no]",got().toString());}
 @Test public void talkNoButton(){post(K,7,talk(false));assertNull(offer());}
 @Test public void talkTwoOfAName(){post(K,1,chat("홍길동",null,"a"));Notification b=new Notification.Builder(l,"c").setContentTitle("홍길동").setContentText("응").setShortcutId("other").addAction(new Notification.Action.Builder(null,"답장",pi("b")).addRemoteInput(new RemoteInput.Builder("words").build()).build()).build();post(K,2,b);post(K,7,talk(true));assertFalse(offer().optBoolean("text"));}
 @Test public void trial(){assertEquals(true,act(Reply.TEST+"1","text","네"));assertTrue(did.isEmpty());}
}
