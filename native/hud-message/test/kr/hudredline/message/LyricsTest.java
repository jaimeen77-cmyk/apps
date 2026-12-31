package kr.hudredline.message;
import android.content.*; import java.io.IOException; import java.util.*;
import org.json.*; import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.Config;
import static org.junit.Assert.*;
/** (1.44) The lyrics' site asked for the car. The words are made up. */
@RunWith(RobolectricTestRunner.class) @Config(sdk=34,manifest=Config.NONE)
public class LyricsTest {
 Context c; List<JSONObject> asked=new ArrayList<>(); List<String> web=new ArrayList<>();
 static final String BODY="[{\"id\":1,\"name\":\"하나\",\"trackName\":\"하나\",\"artistName\":\"가수\",\"albumName\":\"x\",\"duration\":200.5,\"instrumental\":false,\"plainLyrics\":\"가\",\"syncedLyrics\":\"[00:10.00]가\"},{\"trackName\":\"하나\",\"artistName\":\"다른 가수\",\"duration\":200,\"syncedLyrics\":null}]";
 @Before public void up(){c=RuntimeEnvironment.getApplication();Car.paired=true;}
 @After public void down(){Car.words=o->Car.UNREACHABLE;}
 static JSONObject on()throws Exception{return new JSONObject().put("lyrics",true);}
 static JSONObject get(int n,String p)throws Exception{return on().put("get",new JSONObject().put("n",n).put("path",p));}
 /** The car's answers one after another, then "not wanted". */
 void car(Object... l){Iterator<Object> i=Arrays.asList(l).iterator();Car.words=o->{asked.add(o);return i.hasNext()?i.next():new JSONObject().put("lyrics",false);};}
 @Test public void asks()throws Exception{car(on(),get(7,"/api/search?track_name=%ED%95%98"),on());Lyrics.loop(c,(u,s)->{web.add(u);s[0]=200;return BODY;});
  assertEquals(Arrays.asList("https://lrclib.net/api/search?track_name=%ED%95%98"),web);assertEquals(4,asked.size());assertFalse(asked.get(1).has("got"));assertFalse("said once",asked.get(3).has("got"));assertEquals(asked.get(0).getString("phone"),asked.get(2).getString("phone"));
  JSONObject g=asked.get(2).getJSONObject("got");assertEquals(7,g.getInt("n"));assertEquals(200,g.getInt("status"));JSONArray l=new JSONArray(g.getString("body"));assertEquals(2,l.length());assertEquals("[00:10.00]가",l.getJSONObject(0).getString("syncedLyrics"));assertEquals(200.5,l.getJSONObject(0).getDouble("duration"),0);assertFalse(l.getJSONObject(0).has("plainLyrics"));assertFalse("still there: another artist's",l.getJSONObject(1).has("syncedLyrics"));}
 @Test public void trouble()throws Exception{car(get(1,"/api/search?q=a"),get(2,"/api/search?q=b"),get(3,"/api/publish"),get(4,"/api/search?q=d"));int[] n={0};
  Lyrics.loop(c,(u,s)->{web.add(u);if(n[0]++==0)throw new IOException("no internet");if(n[0]==2){s[0]=503;return "";}s[0]=200;return "<html>";});
  assertEquals("phone offline",asked.get(1).getJSONObject("got").getString("error"));assertEquals(503,asked.get(2).getJSONObject("got").getInt("status"));assertEquals("path",asked.get(3).getJSONObject("got").getString("error"));assertEquals("answer",asked.get(4).getJSONObject("got").getString("error"));assertEquals("only the search",3,web.size());}
 @Test public void old()throws Exception{int[] n={0};Car.words=o->{n[0]++;return Car.OLD;};Lyrics.loop(c,(u,s)->"");assertEquals("a helper before 0.15.50: left alone",1,n[0]);}
 @Test public void large()throws Exception{JSONArray l=new JSONArray();String w=String.join("",Collections.nCopies(20000,"가"));for(int i=0;i<30;i++)l.put(new JSONObject().put("trackName","a").put("duration",1).put("syncedLyrics",w));String s=Lyrics.less(l.toString());assertTrue(""+s.length(),s.getBytes("UTF-8").length<200000);assertEquals(30,new JSONArray(s).length());}
 /** Told in the round that the car wants it. */
 @Test public void round()throws Exception{java.util.concurrent.CountDownLatch d=new java.util.concurrent.CountDownLatch(1);Car.words=o->{d.countDown();return new JSONObject().put("lyrics",false);};
  Link.Ask a=new Link.Ask(){public int car(JSONObject o,JSONObject[] r)throws Exception{r[0]=new JSONObject().put("weather",false).put("lyrics",true);return Car.OK;}public String web(String u){return "";}};Link.round(c,a);assertTrue(d.await(5,java.util.concurrent.TimeUnit.SECONDS));}
 @Test public void site()throws Exception{String f=System.getProperty("site");Assume.assumeNotNull(f);java.nio.file.Path p=java.nio.file.Paths.get(f);java.nio.file.Files.write(java.nio.file.Paths.get(f+".less"),Lyrics.less(new String(java.nio.file.Files.readAllBytes(p),"UTF-8")).getBytes("UTF-8"));}
}
