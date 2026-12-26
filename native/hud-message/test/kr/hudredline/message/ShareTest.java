package kr.hudredline.message;
import android.app.Activity; import android.content.*; import android.net.Uri; import android.util.Base64; import android.webkit.WebResourceResponse; import java.io.*;
import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.*; import org.robolectric.shadows.*;
import static org.junit.Assert.*;
/** (1.19) A shared screen's picture out and in, and the clipboard. */
@RunWith(RobolectricTestRunner.class) @Config(sdk=34)
public class ShareTest {
 private Activity a; private Decorate d;
 @Before public void open(){a=Robolectric.buildActivity(Activity.class).setup().get();d=new Decorate(a);}
 private String script(){ShadowLooper.idleMainLooper();return Shadows.shadowOf((android.webkit.WebView)d.view()).getLastEvaluatedJavascript();}
 @Test public void out()throws Exception{byte[] png={1,2,3,4};Uri u=Uri.parse("content://media/external/images/media/1");ByteArrayOutputStream o=new ByteArrayOutputStream();Shadows.shadowOf(a.getContentResolver()).registerOutputStream(u,o);
  assertTrue(d.canShare());assertTrue(d.share(Base64.encodeToString(png,Base64.NO_WRAP)));ShadowLooper.idleMainLooper();assertArrayEquals(png,o.toByteArray());
  Intent i=Shadows.shadowOf(a).getNextStartedActivity();assertEquals(Intent.ACTION_CHOOSER,i.getAction());Intent s=i.getParcelableExtra(Intent.EXTRA_INTENT);assertEquals("image/png",s.getType());assertEquals(u,s.getParcelableExtra(Intent.EXTRA_STREAM));assertTrue((s.getFlags()&Intent.FLAG_GRANT_READ_URI_PERMISSION)!=0);
  assertFalse("no picture",d.share("%%%"));}
 @Test public void before10(){int was=android.os.Build.VERSION.SDK_INT;org.robolectric.util.ReflectionHelpers.setStaticField(android.os.Build.VERSION.class,"SDK_INT",28);try{assertFalse(d.canShare());assertFalse(d.share("AQID"));}finally{org.robolectric.util.ReflectionHelpers.setStaticField(android.os.Build.VERSION.class,"SDK_INT",was);}}
 @Test public void clipboard()throws Exception{d.ready();assertTrue(d.copy("https://x#hr1.abc"));d.paste();assertEquals("fromClipboard(\"https:\\/\\/x#hr1.abc\")",script());
  a.getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("","\");alert(1)//\n\u2028'"));d.paste();String t=script();assertTrue(t,t.startsWith("fromClipboard(\"\\\");alert(1)")&&!t.contains("\n"));
  a.getSystemService(ClipboardManager.class).clearPrimaryClip();d.paste();assertEquals("fromClipboard(\"\")",script());}
 @Test public void in()throws Exception{assertEquals(404,d.file("https://decorate.invalid/picked?1").getStatusCode());d.ready();d.pick();ShadowLooper.idleMainLooper();Intent i=Shadows.shadowOf(a).getNextStartedActivity();assertEquals(Intent.ACTION_GET_CONTENT,i.getAction());assertEquals("image/*",i.getType());
  Uri u=Uri.parse("content://some/picture");Shadows.shadowOf(a.getContentResolver()).registerInputStream(u,new ByteArrayInputStream(new byte[]{9,8}));d.picked(u);assertEquals("fromPicture()",script());
  WebResourceResponse r=d.file("https://decorate.invalid/picked?1");assertEquals("image/jpeg",r.getMimeType());assertEquals(9,r.getData().read());assertEquals(404,d.file("https://evil.example/picked?1").getStatusCode());assertEquals(404,d.file("https://decorate.invalid/other").getStatusCode());}
}
