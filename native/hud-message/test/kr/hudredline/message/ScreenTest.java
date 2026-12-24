package kr.hudredline.message;
import android.content.*; import android.graphics.*; import android.net.Uri; import android.view.*; import android.widget.*; import java.io.*; import java.util.*;
import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.android.controller.ActivityController; import org.robolectric.annotation.*; import org.robolectric.shadows.ShadowLooper;
import static org.junit.Assert.*;
/** (1.7) The three tabs and what each holds, and what of a new version is taken. Needs the app's resources: test_config.properties
 *  with android_resource_apk (build.sh's r.apk). SHOT=folder: pictures of the tabs. */
@RunWith(RobolectricTestRunner.class) @Config(sdk=34,qualifiers="w400dp-h860dp-xhdpi") @GraphicsMode(GraphicsMode.Mode.NATIVE)
public class ScreenTest {
 private Context c; private MainActivity a;
 private void open(){ActivityController<MainActivity> k=Robolectric.buildActivity(MainActivity.class).setup();a=k.get();ShadowLooper.idleMainLooper();}
 @Before public void clean(){c=RuntimeEnvironment.getApplication();Shadows.shadowOf(c.getPackageManager()).setCanRequestPackageInstalls(false);Car.paired=true;Car.sent.clear();Update.said="";Car.prefs(c).edit().clear().putLong("updateAt",System.currentTimeMillis()).commit();}
 @After public void shut(){Car.paired=true;Update.front=null;}
 private static void walk(View v,List<TextView> l){if(v instanceof TextView)l.add((TextView)v);if(v instanceof ViewGroup)for(int i=0;i<((ViewGroup)v).getChildCount();i++)walk(((ViewGroup)v).getChildAt(i),l);}
 private List<TextView> all(){List<TextView> l=new ArrayList<>();walk(a.findViewById(android.R.id.content),l);return l;}
 private boolean has(String s){for(TextView t:all())if(t.getText().toString().contains(s))return true;return false;}
 private void tap(String s){TextView hit=null;for(TextView t:all())if(t.getText().toString().equals(s))hit=t;assertNotNull(s,hit);View v=hit;while(!v.hasOnClickListeners())v=(View)v.getParent();v.performClick();ShadowLooper.idleMainLooper();}
 private void shot(String n)throws Exception{String to=System.getenv("SHOT");if(to==null)return;View v=a.getWindow().getDecorView();Bitmap b=Bitmap.createBitmap(v.getWidth(),v.getHeight(),Bitmap.Config.ARGB_8888);v.draw(new Canvas(b));try(OutputStream o=new FileOutputStream(to+"/"+n+".png")){b.compress(Bitmap.CompressFormat.PNG,100,o);}}
 @Test public void tabs()throws Exception{open();assertTrue(has("HUD에 띄울 것")&&has("카톡")&&has("시험 메시지 보내기")&&!has("캘린더 권한")&&!has("문제 찾기"));
  List<String> replies=new ArrayList<>();for(TextView t:all())if(t instanceof EditText)replies.add(t.getText().toString());assertEquals("[전화할게요, 운전 중이에요, 10분 뒤 도착해요]",replies.toString());shot("message");
  tap("문자");assertFalse(Car.prefs(c).getBoolean("sms",true));assertTrue(Car.prefs(c).getBoolean("kakao",true));
  tap("시험 메시지 보내기");assertEquals("[msg kakao 시험]",Car.sent.toString());assertTrue(has("차에 보냈습니다."));
  tap("일정");assertTrue(has("캘린더 권한")&&!has("카톡")&&!has("차에 보냈습니다."));shot("plan");
  tap("연결");assertTrue(has("알림 접근 허용하기")&&has("자동 업데이트")&&has("문제 찾기 기록")&&has("1.7"));shot("link");
  tap("문제 찾기 기록");assertTrue(Note.on(c)&&has("최근 기록"));a.recreate();}
 @Test public void unpaired()throws Exception{Car.paired=false;open();assertTrue(has("아직 차와 연결하지 않았습니다.")&&!has("시험 메시지 보내기"));shot("first");tap("연결하러 가기");assertTrue(has("QR을 찍어"));}
 @Test public void replyOff(){open();tap("차에서 고른 답장 보내기");assertFalse(has("문구 더하기"));for(TextView t:all())assertFalse(t instanceof EditText);}
 @Test public void rows()throws Exception{Shadows.shadowOf(c.getSystemService(android.app.NotificationManager.class)).setNotificationListenerAccessGranted(new ComponentName(c,Listener.class),true);Shadows.shadowOf(RuntimeEnvironment.getApplication()).grantPermissions(android.Manifest.permission.READ_CALENDAR);Shadows.shadowOf(c.getPackageManager()).setCanRequestPackageInstalls(true);open();assertFalse(has("연결하러 가기"));shot("ready1");tap("일정");assertTrue(has("일정 지금 보내기"));shot("ready2");tap("연결");assertFalse(has("알림 접근 허용하기"));shot("ready3");tap("메시지");tap("문구 더하기");assertEquals(4,Phrases.rows(c).size());tap("처음 문구로 되돌리기");assertEquals(3,Phrases.rows(c).size());}
 @Test public void newer()throws Exception{String sha=String.join("",Collections.nCopies(64,"a"));
  assertNull(Update.news("<html>"));assertNull(Update.news("{\"code\":9,\"name\":\"x y\",\"sha256\":\""+sha+"\"}"));assertNull(Update.news("{\"code\":9,\"name\":\"1.8\",\"sha256\":\"12\"}"));
  int mine=Update.mine(c).versionCode;Car.prefs(c).edit().putString("updateNews","{\"code\":"+mine+",\"name\":\"1.7\",\"sha256\":\""+sha+"\"}").commit();assertNull("the same one",Update.newer(c));open();assertFalse(has("새 버전 1"));
  Car.prefs(c).edit().putString("updateNews","{\"code\":"+(mine+1)+",\"name\":\"1.8\",\"sha256\":\""+sha+"\"}").commit();open();assertTrue(has("새 버전 1.8이 있습니다."));tap("업데이트 보기");assertTrue("allowed first",has("업데이트 설치 허용하기")&&!has("새 버전 1.8 설치"));
  Shadows.shadowOf(c.getPackageManager()).setCanRequestPackageInstalls(true);tap("메시지");tap("연결");assertTrue(has("새 버전 1.8 설치")&&!has("업데이트 설치 허용하기"));shot("update");}
}
