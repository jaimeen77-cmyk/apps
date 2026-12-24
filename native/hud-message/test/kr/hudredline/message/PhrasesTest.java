package kr.hudredline.message;
import android.content.Context; import java.util.*;
import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.*;
import static org.junit.Assert.*;
/** (1.6) The ready replies as kept in the app; compiled as CallsTest is. */
@RunWith(RobolectricTestRunner.class) @Config(sdk=34,manifest=Config.NONE)
public class PhrasesTest {
 @Test public void kept(){Context c=RuntimeEnvironment.getApplication();Phrases.reset(c);assertEquals("[전화할게요, 운전 중이에요, 10분 뒤 도착해요]",Phrases.rows(c).toString());assertNull("the car's own",Phrases.own(c));
  List<String> l=Phrases.rows(c);l.set(0," 가는 중 😀 ");l.add("");Phrases.keep(c,l);assertEquals(4,Phrases.rows(c).size());assertEquals("[\"가는 중 😀\",\"운전 중이에요\",\"10분 뒤 도착해요\"]",Phrases.own(c).toString());
  Phrases.keep(c,Arrays.asList(""," "));assertNull(Phrases.own(c));Phrases.reset(c);assertEquals(3,Phrases.rows(c).size());}
}
