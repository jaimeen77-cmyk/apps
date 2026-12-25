package kr.hudredline.message;
import android.content.Context; import java.util.*;
import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.*;
import static org.junit.Assert.*;
/** (1.6) The ready replies as kept in the app; compiled as CallsTest is. */
@RunWith(RobolectricTestRunner.class) @Config(sdk=34,manifest=Config.NONE)
public class PhrasesTest {
 @Test public void kept(){Context c=RuntimeEnvironment.getApplication();Phrases.MESSAGE.reset(c);assertEquals("[전화할게요, 운전 중이에요, 10분 뒤 도착해요]",Phrases.MESSAGE.rows(c).toString());assertNull("the car's own",Phrases.MESSAGE.own(c));
  List<String> l=Phrases.MESSAGE.rows(c);l.set(0," 가는 중 😀 ");l.add("");Phrases.MESSAGE.keep(c,l);assertEquals(4,Phrases.MESSAGE.rows(c).size());assertEquals("[\"가는 중 😀\",\"운전 중이에요\",\"10분 뒤 도착해요\"]",Phrases.MESSAGE.own(c).toString());
  Phrases.MESSAGE.keep(c,Arrays.asList(""," "));assertNull(Phrases.MESSAGE.own(c));Phrases.MESSAGE.reset(c);assertEquals(3,Phrases.MESSAGE.rows(c).size());}
 /** (1.11, the user) The texts for a declined call: a list of their own. */
 @Test public void apart(){Context c=RuntimeEnvironment.getApplication();Phrases.MESSAGE.reset(c);Phrases.CALL.reset(c);assertEquals("[운전 중이라 못 받아요, 곧 전화할게요, 문자로 남겨 주세요]",Phrases.CALL.rows(c).toString());assertNull(Phrases.CALL.own(c));Phrases.CALL.keep(c,Arrays.asList("나중에"));assertEquals("[\"나중에\"]",Phrases.CALL.own(c).toString());assertNull(Phrases.MESSAGE.own(c));assertEquals(3,Phrases.MESSAGE.rows(c).size());}
}
