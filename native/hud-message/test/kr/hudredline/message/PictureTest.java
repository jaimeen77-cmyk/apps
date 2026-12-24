package kr.hudredline.message;
import android.app.*; import android.content.*; import android.graphics.*; import android.graphics.drawable.Icon; import android.net.Uri; import android.service.notification.*; import java.io.*; import java.nio.file.*; import java.util.*;
import org.json.JSONObject; import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.*; import org.robolectric.shadows.*;
import static org.junit.Assert.*;
/** The emoji and the pictures as the phone draws and sends them (Android's own drawing code). With OUT set: what it sends, for the car's side. */
@RunWith(RobolectricTestRunner.class) @Config(sdk=34,manifest=Config.NONE) @GraphicsMode(GraphicsMode.Mode.NATIVE)
public class PictureTest {
 Listener l; int id=0;
 @Before public void up(){Car.sent.clear();Car.sames.clear();Car.pictures.clear();l=Robolectric.setupService(Listener.class);}
 static byte[] open(String z,int n)throws Exception{java.util.zip.Inflater i=new java.util.zip.Inflater();i.setInput(Base64.getDecoder().decode(z));byte[] b=new byte[n+1];assertEquals(n,i.inflate(b));return b;}
 Bitmap photo(int w,int h){Bitmap b=Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888);Canvas c=new Canvas(b);Paint p=new Paint();p.setShader(new LinearGradient(0,0,0,h,0xFF3080E0,0xFFF0C070,Shader.TileMode.CLAMP));c.drawRect(0,0,w,h,p);p.setShader(null);p.setColor(0xFFFFE060);c.drawCircle(w*0.7f,h*0.3f,h*0.12f,p);return b;}
 Notification chat(String text,Uri u){Person me=new Person.Builder().setName("나").build(),you=new Person.Builder().setName("홍길동").build();Notification.MessagingStyle.Message m=new Notification.MessagingStyle.Message(text,1000,you);if(u!=null)m.setData("image/jpeg",u);return new Notification.Builder(l,"c").setStyle(new Notification.MessagingStyle(me).addMessage(m)).build();}
 void post(Notification x){ShadowNotificationListenerService s=org.robolectric.shadow.api.Shadow.extract(l);String k=s.addActiveNotification("com.kakao.talk",7,x);StatusBarNotification b=null;for(StatusBarNotification i:l.getActiveNotifications())if(i.getKey().equals(k))b=i;l.onNotificationPosted(b);}
 @Test public void emoji()throws Exception{
  JSONObject o=Emoji.of("엄마\u2764\uFE0F",null,"저녁 뭐 먹을까? 🍕🍕 👨‍👩‍👧 🇰🇷 1️⃣ ♥ 123 abc ㅋㅋ");Set<String> k=new HashSet<>();o.keys().forEachRemaining(k::add);
  assertEquals(new HashSet<>(Arrays.asList("❤️","🍕","👨‍👩‍👧","🇰🇷","1️⃣","♥")),k);
  for(String e:k){byte[] b=open(o.getString(e),44*44*4);int seen=0;for(int i=3;i<44*44*4;i+=4)if(b[i]!=0)seen++;assertTrue(e+" "+seen,seen>150);System.out.println(e.length()+" units, "+o.getString(e).length()+" characters");}
  StringBuilder many=new StringBuilder();for(int i=0;i<40;i++)many.appendCodePoint(0x1F600+i);assertTrue(Emoji.of(many.toString()).length()<=12&&Emoji.of(many.toString()).toString().length()<62000);
  assertEquals(0,Emoji.of("",null,"글자만 123").length());}
 @Test public void photo()throws Exception{
  JSONObject o=Photo.of(l,photo(1600,1200));assertEquals(190,o.getInt("w"));assertEquals(143,o.getInt("h"));byte[] b=open(o.getString("z"),190*143*3);assertTrue((b[2]&255)>200&&(b[0]&255)<80);
  assertEquals(60,Photo.of(l,photo(60,40)).getInt("w"));assertEquals(190,Photo.of(l,Icon.createWithBitmap(photo(300,600))).getInt("h"));
  ByteArrayOutputStream j=new ByteArrayOutputStream();photo(3000,2000).compress(Bitmap.CompressFormat.JPEG,90,j);Uri u=Uri.parse("content://com.kakao.talk/1");Shadows.shadowOf(l.getContentResolver()).registerInputStream(u,new ByteArrayInputStream(j.toByteArray()));JSONObject f=Photo.of(l,u);assertEquals(190,f.getInt("w"));assertTrue(Math.abs(f.getInt("h")-127)<=1);
  assertNull(Photo.of(l,Uri.parse("file:///etc/hosts")));Uri bad=Uri.parse("content://x/2");Shadows.shadowOf(l.getContentResolver()).registerInputStream(bad,new ByteArrayInputStream(new byte[]{1,2,3}));assertNull(Photo.of(l,bad));
  String out=System.getenv("OUT");if(out!=null)Files.write(Paths.get(out),new JSONObject().put("emoji",Emoji.of("오늘 저녁 뭐 먹을까? 🍕 도착해 🚗❤️😀")).put("photo",f).toString().getBytes("UTF-8"));}
 /** First the words, then the same with its picture: told twice, by one mark; not a third time, nor when the picture goes. */
 @Test public void later(){Uri u=Uri.parse("content://com.kakao.talk/1");post(chat("사진을 보냈습니다.",null));post(chat("사진을 보냈습니다.",u));post(chat("사진을 보냈습니다.",u));post(chat("사진을 보냈습니다.",null));
  assertEquals("[msg kakao 홍길동, msg kakao 홍길동]",Car.sent.toString());assertEquals(Car.sames.get(0),Car.sames.get(1));assertEquals(Arrays.asList(null,u),Car.pictures);}
 @Test public void large(){Bitmap b=photo(400,300);post(new Notification.Builder(l,"c").setContentTitle("홍길동").setContentText("사진").setStyle(new Notification.BigPictureStyle().bigPicture(b)).build());assertEquals(1,Car.sent.size());assertNotNull(Car.pictures.get(0));}
 /** (1.3) KakaoTalk's own emoji, by name; an unknown name and other brackets stay. */
 @Test public void kakao(){assertEquals("오늘 😢😄 갈게 (2시) (강남역) ❤️(굿즈)👍",Kakao.emoji("오늘 (슬픔)(헤헤) 갈게 (2시) (강남역) (하트)(굿즈)(굿)"));assertEquals("$1 (",Kakao.emoji("$1 ("));assertEquals(1,Emoji.of(Kakao.emoji("(슬픔)")).length());}
 Notification.Extender watch(){android.os.Bundle w=new android.os.Bundle(),x=new android.os.Bundle();w.putParcelable("background",photo(50,50));x.putBundle("android.wearable.EXTENSIONS",w);return b->b.addExtras(x);}
 @Test public void places(){Notification x=new Notification.Builder(l,"c").setLargeIcon(photo(40,40)).setStyle(new Notification.BigPictureStyle().bigPicture(photo(40,30))).extend(watch()).build();String s=Photo.places(x);System.out.println(s);assertTrue(s,s.contains("picture")&&s.contains("argeIcon")&&s.contains("background 50x50"));assertEquals("none",Photo.places(new Notification()));
  assertNotNull(Photo.in(new Notification.Builder(l,"c").extend(watch()).build(),null));}
}
