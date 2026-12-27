package kr.hudredline.message;
import android.content.*; import java.util.*; import java.util.concurrent.*; import org.json.*;
import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.*;
import static org.junit.Assert.*;
/** (1.13) The saved screens and their way to the car: when the phone asks, what it sends, and what the tab is told. */
@RunWith(RobolectricTestRunner.class) @Config(sdk=34)
public class ScreensTest {
 private Context c; private final BlockingQueue<JSONObject> asked=new LinkedBlockingQueue<>(); private final BlockingQueue<Object> answers=new LinkedBlockingQueue<>();
 private static final String TWO="{\"v\":\"two\",\"small\":false,\"list\":[{\"id\":\"a\",\"name\":\"출근\",\"small\":false,\"savedAt\":1,\"values\":{\"hudDesign\":\"rl-needle\"}},{\"id\":\"b\",\"name\":\"비\",\"small\":true,\"savedAt\":2,\"values\":{}}]}";
 @Before public void clean(){c=RuntimeEnvironment.getApplication();Car.paired=true;Screens.open=false;Car.screens=o->{asked.add(o);Object r=answers.poll(20,TimeUnit.SECONDS);return r==null?Car.UNREACHABLE:r;};}
 @After public void stop()throws Exception{Screens.open=false;Car.paired=false;Car.screens=o->Car.NO_WIFI;answers.add(Car.NO_WIFI);answers.add(Car.NO_WIFI);until("off");Car.paired=true;}
 private JSONObject question()throws Exception{JSONObject o=asked.poll(10,TimeUnit.SECONDS);assertNotNull("asked",o);return o;}
 private void until(String s)throws Exception{boolean was=Car.paired;Car.paired=true;try{for(int i=0;i<100&&!Screens.now(c).getString("link").equals(s);i++)Thread.sleep(50);assertEquals(s,Screens.now(c).getString("link"));}finally{Car.paired=was;}}
 private static JSONObject o(String s)throws Exception{return new JSONObject(s);}
 @Test public void way()throws Exception{
  Screens.save(c,"{\"v\":\"none\",\"list\":[]}");Screens.wake(c);assertNull("nothing saved, the app closed: not asked",asked.poll(300,TimeUnit.MILLISECONDS));
  assertTrue(Screens.save(c,TWO));assertEquals(TWO,Screens.load(c));assertNull("the car is not there yet",asked.poll(300,TimeUnit.MILLISECONDS));
  Screens.wake(c);Screens.wake(c);JSONObject q=question();assertTrue(q.getBoolean("screens")&&q.getString("phone").length()>20&&!q.has("list"));assertEquals("two",q.getString("v"));assertNull("one at a time",asked.poll(300,TimeUnit.MILLISECONDS));
  answers.add(o("{\"need\":true}"));q=question();assertEquals(2,q.getJSONArray("list").length());assertEquals("출근",q.getJSONArray("list").getJSONObject(0).getString("name"));
  assertTrue("not connected before the car has them",Screens.now(c).isNull("car"));
  answers.add(o("{\"now\":{\"v\":\"n1\",\"small\":true,\"app\":\"1.6.98\",\"values\":{\"hudDesign\":\"rl-arc\"}}}"));q=question();assertFalse(q.has("list"));assertEquals("n1",q.getString("now"));until("on");assertTrue(Screens.now(c).getJSONObject("car").getBoolean("small"));
  // saved while a question waits in the car: a new one at once, the older loop ends
  assertTrue(Screens.save(c,TWO.replace("\"two\"","\"three\"")));q=question();assertEquals("three",q.getString("v"));answers.add(o("{}"));answers.add(o("{}"));q=question();assertNull("one loop is left",asked.poll(500,TimeUnit.MILLISECONDS));
  answers.add(o("{\"other\":true}"));until("other");assertTrue("nothing of the car then",Screens.now(c).isNull("car"));}
 @Test public void gone()throws Exception{Screens.save(c,TWO);Screens.wake(c);question();answers.add(o("{}"));question();until("on");answers.add(Car.UNREACHABLE);question();answers.add(o("{}"));question();until("on");answers.add(Car.OFF);until("off");assertTrue(Screens.now(c).isNull("car"));
  Screens.wake(c);question();answers.add(o("{}"));question();until("on");}
 @Test public void old()throws Exception{Screens.save(c,TWO);Screens.wake(c);question();answers.add(Car.OLD);until("old");Screens.wake(c);assertNull("not again at once",asked.poll(300,TimeUnit.MILLISECONDS));
  java.lang.reflect.Field f=Screens.class.getDeclaredField("oldAt");f.setAccessible(true);f.setLong(null,-60000);Screens.wake(c);question();answers.add(o("{}"));question();until("on");}
 @Test public void kept(){assertFalse(Screens.save(c,"no"));assertFalse(Screens.save(c,"{\"list\":[1,2,3,4,5,6,7,8,9]}"));assertTrue(Screens.save(c,"{\"list\":[1,2,3,4,5,6,7,8]}"));}
}
