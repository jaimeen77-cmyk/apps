package kr.hudredline.message;
import android.content.*; import android.graphics.*; import android.net.Uri; import android.view.*; import android.widget.*; import java.io.*; import java.util.*;
import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.android.controller.ActivityController; import org.robolectric.annotation.*; import org.robolectric.shadows.ShadowLooper;
import static org.junit.Assert.*;
/** (1.7) The tabs and what each holds, and what of a new version is taken. Needs the app's resources: test_config.properties
 *  with android_resource_apk (build.sh's r.apk). SHOT=folder: pictures of the tabs. */
@RunWith(RobolectricTestRunner.class) @Config(sdk=34,qualifiers="w400dp-h860dp-xhdpi") @GraphicsMode(GraphicsMode.Mode.NATIVE)
public class ScreenTest {
 private Context c; private MainActivity a;
 private void open(){ActivityController<MainActivity> k=Robolectric.buildActivity(MainActivity.class).setup();a=k.get();ShadowLooper.idleMainLooper();}
 @Before public void clean(){c=RuntimeEnvironment.getApplication();Shadows.shadowOf(c.getPackageManager()).setCanRequestPackageInstalls(false);Car.link=Car.OK;Car.paired=true;Car.sent.clear();Update.said="";Car.prefs(c).edit().clear().putLong("updateAt",System.currentTimeMillis()).commit();}
 @After public void shut(){Car.paired=true;Update.front=null;}
 private static void walk(View v,List<TextView> l){if(v instanceof TextView)l.add((TextView)v);if(v instanceof ViewGroup)for(int i=0;i<((ViewGroup)v).getChildCount();i++)walk(((ViewGroup)v).getChildAt(i),l);}
 private List<TextView> all(){List<TextView> l=new ArrayList<>();walk(a.findViewById(android.R.id.content),l);return l;}
 private boolean has(String s){for(TextView t:all())if(t.getText().toString().contains(s))return true;return false;}
 private void tap(String s){TextView hit=null;for(TextView t:all())if(t.getText().toString().equals(s))hit=t;assertNotNull(s,hit);View v=hit;while(!v.hasOnClickListeners())v=(View)v.getParent();v.performClick();ShadowLooper.idleMainLooper();}
 private void shot(String n)throws Exception{String to=System.getenv("SHOT");if(to==null)return;View v=a.getWindow().getDecorView();Bitmap b=Bitmap.createBitmap(v.getWidth(),v.getHeight(),Bitmap.Config.ARGB_8888);v.draw(new Canvas(b));try(OutputStream o=new FileOutputStream(to+"/"+n+".png")){b.compress(Bitmap.CompressFormat.PNG,100,o);}}
 @Test public void tabs()throws Exception{open();assertTrue(has("메시지와 전화")&&has("비 소식·눈 소식")&&has("배터리가 적을 때 알림")&&has("Open-Meteo.com")&&has("카톡")&&has("시험 메시지 보내기")&&!has("캘린더 권한")&&!has("문제 찾기"));
  List<String> replies=new ArrayList<>();for(TextView t:all())if(t instanceof EditText)replies.add(t.getText().toString());assertEquals("[전화할게요, 운전 중이에요, 10분 뒤 도착해요, 운전 중이라 못 받아요, 곧 전화할게요, 문자로 남겨 주세요]",replies.toString());shot("message");
  tap("문자");assertFalse(Car.prefs(c).getBoolean("sms",true));assertTrue(Car.prefs(c).getBoolean("kakao",true));
  tap("시험 메시지 보내기");assertEquals("[msg kakao 시험]",Car.sent.toString());assertTrue(has("차에 보냈습니다."));
  tap("일정");assertTrue(has("캘린더 권한")&&!has("카톡")&&!has("차에 보냈습니다."));shot("plan");
  tap("연결");assertTrue(has("알림 접근 허용하기")&&has("자동 업데이트")&&has("문제 찾기 기록")&&has("1.42"));shot("link");
  tap("문제 찾기 기록");assertTrue(Note.on(c)&&has("최근 기록"));a.recreate();}
 /** (1.13) The Decorate tab: only this app's own files, kept while the tabs change, the back key asked of the page first. */
 @Test public void decorate()throws Exception{open();tap("꾸미기");android.webkit.WebView w=web(a.findViewById(android.R.id.content));assertNotNull(w);assertEquals("https://decorate.invalid/index.html",Shadows.shadowOf(w).getLastLoadedUrl());assertFalse(w.getSettings().getAllowFileAccess());shot("decorate");
  Decorate d=(Decorate)Shadows.shadowOf(w).getJavascriptInterface("Phone");try(InputStream in=d.file("https://decorate.invalid/index.html").getData()){assertTrue(new String(in.readAllBytes(),"UTF-8").contains("app.js"));}assertEquals("text/javascript",d.file("https://decorate.invalid/app.js").getMimeType());
  for(String u:new String[]{"https://example.com/index.html","https://decorate.invalid/../AndroidManifest.xml","file:///android_asset/web/app.js","https://decorate.invalid/favicon.ico"})assertEquals(u,404,d.file(u).getStatusCode());
  tap("일정");assertNull(web(a.findViewById(android.R.id.content)));tap("꾸미기");assertSame(w,web(a.findViewById(android.R.id.content)));
  assertTrue(d.save("{\"v\":\"a\",\"list\":[]}"));assertEquals("{\"v\":\"a\",\"list\":[]}",d.load());d.ready();ShadowLooper.idleMainLooper();assertTrue(Shadows.shadowOf(w).getLastEvaluatedJavascript().startsWith("fromPhone({"));
  a.onBackPressed();assertEquals("goBack()",Shadows.shadowOf(w).getLastEvaluatedJavascript());assertFalse(a.isFinishing());Shadows.shadowOf(w).getLastEvaluatedJavascriptCallback().onReceiveValue("true");assertFalse(a.isFinishing());a.onBackPressed();Shadows.shadowOf(w).getLastEvaluatedJavascriptCallback().onReceiveValue("false");assertTrue(a.isFinishing());}
 private static android.webkit.WebView web(View v){if(v instanceof android.webkit.WebView)return (android.webkit.WebView)v;if(v instanceof ViewGroup)for(int i=0;i<((ViewGroup)v).getChildCount();i++){android.webkit.WebView w=web(((ViewGroup)v).getChildAt(i));if(w!=null)return w;}return null;}
 @Test public void unpaired()throws Exception{Car.paired=false;open();assertTrue(has("아직 차를 등록하지 않았습니다.")&&!has("시험 메시지 보내기"));shot("first");tap("연결하러 가기");assertTrue(has("QR을 찍어")&&has("차 찾기"));shot("pair1");}
 /** (1.12, the user) Without the QR: the car found, the digits, and what is said when it does not work. */
 @Test public void digits()throws Exception{Car.paired=false;try{open();tap("연결하러 가기");
  Car.find=Car.NO_WIFI;tap("차 찾기");assertTrue(has("Wi-Fi에 연결되어 있지 않습니다")&&has("차 찾기"));shot("pair-nowifi");Car.find=Car.CLOSED;tap("차 찾기");assertTrue(has("등록 화면이 닫혀"));Car.find=Car.OLD;tap("차 찾기");assertTrue(has("옛 버전"));Car.find=Car.UNREACHABLE;tap("차 찾기");assertTrue(has("차를 찾지 못했습니다"));
  Car.find=Car.OK;tap("차 찾기");assertTrue(has("숫자 6자리를 넣으세요")&&!has("찾지 못했습니다"));type("482913");shot("pair2");type("48");tap("등록하기");assertTrue(has("모두 넣어"));type("482913");
  Car.enter=Car.WRONG_CODE;tap("등록하기");assertEquals("482913",Car.typed);assertTrue(has("맞지 않습니다")&&has("등록하기"));Car.enter=Car.TRIES;type("111111");tap("등록하기");assertTrue(has("여러 번 틀렸습니다")&&has("차 찾기"));
  tap("차 찾기");type("482913");Car.enter=Car.OK;tap("등록하기");assertTrue(has("차를 등록했습니다")&&has("등록됨")&&!has("차 찾기"));shot("pair3");tap("차 다시 등록하기");assertTrue(has("차 찾기"));Car.find=Car.AGAIN;tap("차 찾기");assertTrue(has("다시 연결했습니다")&&!has("차 찾기"));shot("pair4");}finally{Car.find=Car.enter=Car.OK;}}
 /** (1.24, the user) a speed camera file: what the car has, chosen here, what becomes of it. */
 @Test public void cams()throws Exception{org.json.JSONObject[] kept={null};int[] fail={0};Car.cams=o->fail[0]!=0?(Object)fail[0]:o==null?new org.json.JSONObject().put("now",kept[0]==null?org.json.JSONObject.NULL:kept[0]):o.getInt("n")<10?new org.json.JSONObject().put("error","not_cams"):(kept[0]=new org.json.JSONObject().put("ok",true).put("count",39651).put("date",20261201));
  try{Cams.there(c,false);Cams.said="";open();tap("연결");wait("없음");shot("cams1");tap("단속 카메라 파일 올리기");Intent i=Shadows.shadowOf(a).getNextStartedActivityForResult().intent;assertEquals(Intent.ACTION_OPEN_DOCUMENT,i.getAction());assertEquals("*/*",i.getType());
   pick(4);wait("읽을 수 없는 파일입니다");assertTrue(has("없음"));shot("cams2");pick(5000);wait("차에 올렸습니다");assertTrue(has("2026년 12월 1일 자료 · 39,651곳")&&!has("읽을 수 없는"));shot("cams3");page("cams3-page");
   fail[0]=Car.OLD;pick(5000);wait("앞차 도우미를 업데이트");fail[0]=Car.NO_WIFI;pick(5000);wait("차 Wi-Fi에 연결하세요");pick(12*1024*1024+1);wait("12MB까지");assertTrue(has("39,651곳"));Car.paired=false;open();tap("연결");assertFalse(has("단속 카메라 파일 올리기"));}finally{Car.cams=o->Car.UNREACHABLE;Cams.there(c,false);Cams.said="";}}
 private void pick(int n){Uri u=Uri.parse("content://files/"+n);Shadows.shadowOf(c.getContentResolver()).registerInputStream(u,new ByteArrayInputStream(new byte[n]));a.onActivityResult(Cams.PICK,android.app.Activity.RESULT_OK,new Intent().setData(u));}
 private void wait(String s)throws Exception{for(int i=0;i<200&&!has(s);i++){Thread.sleep(20);ShadowLooper.idleMainLooper();}assertTrue(s,has(s));}
 private void type(String s){for(TextView t:all())if(t instanceof EditText)t.setText(s);}
 /** (1.8, the user) registered is not connected: what the car answers now, and a change while the app is open. */
 @Test public void away()throws Exception{Car.link=Car.NO_WIFI;open();assertTrue(has("차와 연결 안 됨")&&!has("차와 연결됨"));shot("away1");tap("연결");assertTrue(has("등록됨")&&has("지금 연결")&&!has("연결됨"));shot("away2");
  View kept=a.findViewById(android.R.id.content);View inside=((ViewGroup)kept).getChildAt(0);Car.link=Car.OK;ShadowLooper.idleMainLooper(6,java.util.concurrent.TimeUnit.SECONDS);assertTrue(has("차와 연결됨"));assertSame("not drawn anew",inside,((ViewGroup)kept).getChildAt(0));
  Car.link=Car.OFF;ShadowLooper.idleMainLooper(6,java.util.concurrent.TimeUnit.SECONDS);assertTrue(has("차에서 꺼져 있음")&&!has("차와 연결됨"));}
 /** (1.9) The weather: what it waits for; nothing said of it with both switched off. */
 @Test public void weather(){Link.said=Link.OFF;open();assertTrue(has("차 화면에서 켜 주세요"));Link.said=Link.GOT;tap("지금 날씨");assertFalse(Car.prefs(c).getBoolean("weather",true));assertTrue(has("마지막으로 받은 때")&&!has("켜 주세요"));tap("비 소식·눈 소식");assertFalse(has("마지막으로 받은 때"));Link.said=Link.NOT_ASKED;}
 @Test public void replyOff(){open();tap("차에서 고른 답장 보내기");for(TextView t:all())assertFalse(t instanceof EditText&&t.getText().toString().equals("전화할게요"));tap("전화 거절하고 문자 보내기");assertFalse(has("문구 더하기")||has("권한 허용하기")||has("시험 전화 보내기"));for(TextView t:all())assertFalse(t instanceof EditText);}
 /** (1.11) A declined call's section: what is allowed, and its own texts. */
 @Test public void decline()throws Exception{open();assertTrue(has("전화 거절 메시지")&&has("꺼짐: 거절 못 함")&&has("꺼짐: 번호를 모름")&&has("꺼짐: 문자 못 보냄")&&has("권한 허용하기"));page("decline1");
  Shadows.shadowOf(RuntimeEnvironment.getApplication()).grantPermissions("android.permission.ANSWER_PHONE_CALLS","android.permission.READ_PHONE_STATE","android.permission.READ_CALL_LOG","android.permission.SEND_SMS");open();assertTrue(!has("권한 허용하기")&&has("휴대폰 번호로 온 전화에만"));page("decline2");tap("시험 전화 보내기");assertEquals("[ring tel 시험]",Car.sent.toString());assertTrue(has("약 20초 동안 울립니다"));ShadowLooper.idleMainLooper(30,java.util.concurrent.TimeUnit.SECONDS);assertEquals("end tel 시험",Car.sent.get(Car.sent.size()-1));assertEquals(7,Car.sent.size());}
 private void page(String n)throws Exception{String to=System.getenv("SHOT");if(to==null)return;ScrollView[] s={null};find(a.findViewById(android.R.id.content),s);View v=s[0].getChildAt(0);Bitmap b=Bitmap.createBitmap(v.getWidth(),v.getHeight(),Bitmap.Config.ARGB_8888);Canvas k=new Canvas(b);k.drawColor(0xFF111417);v.draw(k);try(OutputStream o=new FileOutputStream(to+"/"+n+".png")){b.compress(Bitmap.CompressFormat.PNG,100,o);}}
 private static void find(View v,ScrollView[] s){if(v instanceof ScrollView)s[0]=(ScrollView)v;else if(v instanceof ViewGroup)for(int i=0;i<((ViewGroup)v).getChildCount();i++)find(((ViewGroup)v).getChildAt(i),s);}
 @Test public void rows()throws Exception{Shadows.shadowOf(c.getSystemService(android.app.NotificationManager.class)).setNotificationListenerAccessGranted(new ComponentName(c,Listener.class),true);Shadows.shadowOf(RuntimeEnvironment.getApplication()).grantPermissions(android.Manifest.permission.READ_CALENDAR);Shadows.shadowOf(c.getPackageManager()).setCanRequestPackageInstalls(true);open();assertFalse(has("연결하러 가기"));shot("ready1");tap("일정");assertTrue(has("일정 지금 보내기"));shot("ready2");tap("연결");assertFalse(has("알림 접근 허용하기"));shot("ready3");tap("알림");tap("문구 더하기");assertEquals(4,Phrases.CALL.rows(c).size());tap("처음 문구로 되돌리기");assertEquals(3,Phrases.CALL.rows(c).size());}
 @Test public void newer()throws Exception{String sha=String.join("",Collections.nCopies(64,"a"));
  assertNull(Update.news("<html>"));assertNull(Update.news("{\"code\":9,\"name\":\"x y\",\"sha256\":\""+sha+"\"}"));assertNull(Update.news("{\"code\":9,\"name\":\"1.8\",\"sha256\":\"12\"}"));
  int mine=Update.mine(c).versionCode;Car.prefs(c).edit().putString("updateNews","{\"code\":"+mine+",\"name\":\"1.8\",\"sha256\":\""+sha+"\"}").commit();assertNull("the same one",Update.newer(c));open();assertFalse(has("새 버전 1"));
  Car.prefs(c).edit().putString("updateNews","{\"code\":"+(mine+1)+",\"name\":\"1.9\",\"sha256\":\""+sha+"\"}").commit();open();assertTrue(has("새 버전 1.9이 있습니다."));tap("업데이트 보기");assertTrue("allowed first",has("업데이트 설치 허용하기")&&!has("새 버전 1.9 설치"));
  Shadows.shadowOf(c.getPackageManager()).setCanRequestPackageInstalls(true);tap("알림");tap("연결");assertTrue(has("새 버전 1.9 설치")&&!has("업데이트 설치 허용하기"));shot("update");}
}
